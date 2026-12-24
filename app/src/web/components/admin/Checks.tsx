// What people who check phrases (/help, and a recorder's link) would say differently, phrase by phrase: the sentences
// they'd say instead, the most wanted one first, then how many say what is wrong with ours. deploy/checks.sh prints
// the same in a terminal. Done hides a phrase's answers for good; until a refresh it can be undone.
import { useCallback, useEffect, useState } from 'react'
import { normKey } from '@shared/api'
import { sentence } from '@shared/checkQueue'
import type { AdminCheck, Reason } from '@shared/checks'
import { api } from '../../lib/api'
import { cn } from '../../lib/cn'
import { CopyButton } from '../phrases/CopyButton'
import { C, REASON_TEXT } from '../record/checkStrings'
import { Button } from '../ui/Button'
import { ago } from '../ui/format'
import { APP_NAMES, Note, Panel, Translate, type View } from './bits'
import { courseOfId } from './CardLabel'

const SHOWN = 20
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** By what `key` says, the biggest group first. */
function together(list: AdminCheck[], key: (c: AdminCheck) => string): AdminCheck[][] {
  const groups = new Map<string, AdminCheck[]>()
  for (const c of list) groups.set(key(c), [...(groups.get(key(c)) ?? []), c])
  return [...groups.values()].sort((a, b) => b.length - a.length)
}
/** Everything said about the same words, and the same question of ours. In the order it came: newest first. */
export function byPhrase(list: AdminCheck[]): AdminCheck[][] {
  const groups = new Map<string, AdminCheck[]>()
  for (const c of list) {
    const key = [c.noteId, normKey(c.km), normKey(c.en), normKey(c.ask ?? '')].join('|')
    groups.set(key, [...(groups.get(key) ?? []), c])
  }
  return [...groups.values()]
}
const wanted = (list: AdminCheck[]) => together(list.filter((c) => c.theirs), (c) => sentence(c.theirs!)).map((same) => ({ theirs: same[0].theirs!, n: same.length }))
const reasons = (list: AdminCheck[]) => [...another(list), ...faults(list)]
/** "I'd say it another way", without how. */
const another = (list: AdminCheck[]) => {
  const n = list.filter((c) => !c.why && !c.theirs && !c.comment).length
  return n ? [`${n}: ${C.another.en}`] : []
}
const faults = (list: AdminCheck[]) => together(list.filter((c) => c.why), (c) => c.why!).map((same) => `${same.length}: ${REASON_TEXT[same[0].why as Reason]?.en ?? same[0].why}`)
const rights = ([c]: AdminCheck[]) => (c.right ? `${c.right} said Right${c.all ? `, ${c.all} of them that the other ways are fine too` : ''}` : null)

/** To paste into a chat. */
export function checksAsText(list: AdminCheck[]): string {
  const [c] = list
  return [
    `${c.noteId}: ${c.km} = ${c.en}`,
    c.ask && `? ${c.ask}`,
    ...wanted(list).map((w) => `→ ${w.n} would say: ${w.theirs}`),
    ...reasons(list),
    rights(list),
    ...list.map((x) => x.comment && `(${x.comment})`),
  ]
    .filter(Boolean)
    .join('\n')
}

function Row({ list, view }: { list: AdminCheck[]; view: View }) {
  const [c] = list
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const toggle = async () => {
    setBusy(true)
    setError(null)
    try {
      for (const x of list) await api(`/api/admin/checks/${x.id}/done`, { body: { done: !done, updatedAt: x.updatedAt } })
      setDone(!done)
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(false)
    }
  }
  const ways = wanted(list)
  const known = [...new Set(list.filter((x) => !x.open).map((x) => x.recorderName || 'Somebody'))]
  const open = list.filter((x) => x.open)
  // Whoever is on the thank-you list by name; the others only as a number.
  const named = [...new Set(open.map((x) => x.recorderName).filter(Boolean))]
  const who = [...known, ...(open.length ? [`${named.length ? `${named.join(', ')} · ` : ''}${open.length} on /help`] : [])].join(', ')
  const right = rights(list)
  return (
    <li className="py-3 text-[14px]" aria-label={c.noteId}>
      <div className={cn('min-w-0 break-words', done && 'opacity-50')}>
        <p className="text-muted">{c.en}</p>
        <p lang="km" className={cn('whitespace-pre-line text-[17px]', ways.length && 'text-muted')}>
          {c.km}
        </p>
        {c.ask && <p className="text-muted">We asked: {c.ask}</p>}
        {ways.map((w) => (
          <div key={w.theirs} className="mt-1">
            <p className="text-[13px] text-muted">{w.n} would say:</p>
            <p lang="km" className="whitespace-pre-line text-[19px] font-semibold">
              {w.theirs}
            </p>
          </div>
        ))}
        {reasons(list).map((r) => (
          <p key={r} className="mt-1">
            {r}
          </p>
        ))}
        {right && <p className="mt-1 text-muted">{right}</p>}
        {list.map(
          (x) =>
            x.comment && (
              <p key={x.id} className="mt-1 whitespace-pre-wrap border-l-2 border-line pl-3">
                {x.comment}
              </p>
            ),
        )}
        <div className="mt-1 text-[12px] text-muted">
          {view === 'both' && `${APP_NAMES[courseOfId(c.noteId)]} · `}
          {who} · {ago(c.updatedAt)}
        </div>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <CopyButton size="sm" text={checksAsText(list)} />
        <Button size="sm" variant="secondary" loading={busy} onClick={() => void toggle()} aria-label={`${done ? 'Undo' : 'Done'}: ${c.noteId}`}>
          {done ? 'Undo' : 'Done'}
        </Button>
        <Translate text={[...ways.map((w) => w.theirs), ...list.map((x) => x.comment)].filter(Boolean).join('\n')} />
      </div>
      {error && <p className="mt-1 text-again">{error}</p>}
    </li>
  )
}

export function Checks({ view }: { view: View }) {
  const [checks, setChecks] = useState<AdminCheck[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  const load = useCallback(() => {
    api<AdminCheck[]>('/api/admin/checks').then(
      (c) => {
        setChecks(c)
        setError(null)
      },
      (e: unknown) => setError(errText(e)),
    )
  }, [])
  useEffect(load, [load])

  const list = byPhrase(checks?.filter((c) => view === 'both' || courseOfId(c.noteId) === view) ?? [])
  return (
    <Panel
      title={list.length ? `Said differently (${list.length.toLocaleString()})` : 'Said differently'}
      action={
        <Button size="sm" variant="ghost" onClick={load}>
          Refresh
        </Button>
      }
    >
      {error ? (
        <p className="text-[14px] text-again">{error}</p>
      ) : !checks ? (
        <p className="text-[14px] text-muted">Loading…</p>
      ) : !list.length ? (
        <p className="text-[14px] text-muted">Nothing open. When someone checking phrases would say one differently, it shows up here.</p>
      ) : (
        <>
          <ul className="-my-3 divide-y divide-line">
            {(all ? list : list.slice(0, SHOWN)).map((c) => (
              <Row key={c.map((x) => `${x.id}/${x.updatedAt}`).join()} list={c} view={view} />
            ))}
          </ul>
          {list.length > SHOWN && !all && (
            <Button size="sm" variant="secondary" className="mt-4" onClick={() => setAll(true)}>
              Show all
            </Button>
          )}
          <Note>Fix the phrase in the deck, then tap Done. Once its text changes, it’s asked again.</Note>
        </>
      )}
    </Panel>
  )
}
