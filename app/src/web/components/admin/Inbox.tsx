// What people wrote, in three parts (lib/admin/inbox.ts): messages, phrases to fix, wishes.
// "Done" only hides: Undo brings it back, and the server keeps it for 90 days.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { APP_FEEDBACK_ID, type AdminFlag, type FlagKind, type FlagsCleared } from '@shared/api'
import type { Deck } from '@shared/content'
import { api } from '../../lib/api'
import { shownOf, shownText } from '../../lib/flagged'
import { contactParts, FLOOD, sortInbox, type PhraseFlags } from '../../lib/admin/inbox'
import { cn } from '../../lib/cn'
import { Button } from '../ui/Button'
import { Segmented } from '../ui/Segmented'
import { ago } from '../ui/format'
import { APP_NAMES, away, linkClass, Note, Panel, Translate, type View } from './bits'
import { CardLabel, courseOfId, type Decks } from './CardLabel'

const KIND: Record<FlagKind, string> = { unnatural: 'Sounds off', wrong: 'Wrong', comment: 'Comment' }
const SHOWN = 20
/** Nothing here can be tapped for this long after a clear: the second tap of a double tap would hit the row that moved up, or Undo. */
const DOUBLE_TAP_MS = 500
/** As many as the server sends in one go (routes/admin.ts FLAG_PAGE): then there may be older ones. */
const PAGE = 1000

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e))
const appOf = (f: AdminFlag) => (f.noteId === APP_FEEDBACK_ID.en ? 'en' : f.noteId === APP_FEEDBACK_ID.km ? 'km' : courseOfId(f.noteId))

type Part = 'messages' | 'phrases' | 'wished'

function Contact({ text }: { text: string }) {
  return (
    <p className="mt-1 break-words">
      Answer at:{' '}
      {contactParts(text).map((p, i) =>
        p.href ? (
          <a key={i} href={p.href} {...away} className={cn(linkClass, 'inline-block py-1')}>
            {p.text}
          </a>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </p>
  )
}

/** When it came and from what. The phone's number is only good within this list. */
function From({ f, clearPhone, children }: { f: AdminFlag; clearPhone: (f: AdminFlag) => void; children?: ReactNode }) {
  return (
    <div className="mt-1 text-[12px] text-muted">
      {children}
      {ago(f.createdAt)}
      {f.phone && ` · ${f.phone}`}
      {f.fromDevice > 1 && ` · phone ${f.device}`}
      {f.fromDevice >= FLOOD && (
        <button type="button" onClick={() => clearPhone(f)} className={cn(linkClass, 'block py-1.5')}>
          Clear all {f.fromDevice.toLocaleString()} from this phone
        </button>
      )}
    </div>
  )
}

interface RowProps {
  flags: AdminFlag[]
  label: string
  done: string
  selecting: boolean
  selected: ReadonlySet<string>
  toggle: (flags: AdminFlag[]) => void
  clear: (flags: AdminFlag[]) => void
  busy: boolean
  children: ReactNode
}

/** One thing to deal with, however many people sent it. */
function Row({ flags, label, done, selecting, selected, toggle, clear, busy, children }: RowProps) {
  const checked = flags.every((f) => selected.has(f.id))
  return (
    <li className="flex items-start gap-3 py-3 text-[14px]">
      {selecting && (
        <label className="-m-2 flex size-11 shrink-0 cursor-pointer items-center justify-center">
          <input type="checkbox" checked={checked} onChange={() => toggle(flags)} aria-label={`Select: ${label}`} className="size-5 accent-accent" />
        </label>
      )}
      <div className="min-w-0 flex-1">{children}</div>
      {!selecting && (
        <Button size="sm" variant="secondary" disabled={busy} aria-label={`${done}: ${label}`} onClick={() => clear(flags)}>
          {done}
        </Button>
      )}
    </li>
  )
}

function More({ open, setOpen, children }: { open: boolean; setOpen: (open: boolean) => void; children: string }) {
  return (
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={cn(linkClass, 'mt-1 inline-flex min-h-9 items-center gap-1 text-[13px]')}>
      {open ? 'Show fewer' : children}
      <ChevronDown size={14} className={open ? 'rotate-180' : undefined} aria-hidden />
    </button>
  )
}

/** One message, or a flood of them from one phone. */
function Message({ list, app, clearPhone }: { list: AdminFlag[]; app: string; clearPhone: (f: AdminFlag) => void }) {
  const [open, setOpen] = useState(false)
  const shown = open ? list : list.slice(0, 3)
  const contacts = [...new Set(list.map((f) => f.suggestion).filter((s): s is string => !!s))]
  return (
    <>
      {list.length > 1 && <p className="font-semibold">{list.length.toLocaleString()} messages from one phone</p>}
      {shown.map((f) => (
        <p key={f.id} className="line-clamp-[12] whitespace-pre-wrap break-words [&+p]:mt-1">
          {f.text}
        </p>
      ))}
      <Translate text={shown.map((f) => f.text ?? '').join('\n')} />
      {contacts.map((c) => (
        <Contact key={c} text={c} />
      ))}
      <From f={list[0]} clearPhone={clearPhone}>
        {app}
      </From>
      {list.length > 3 && (
        <More open={open} setOpen={setOpen}>
          {`${(list.length - 3).toLocaleString()} more`}
        </More>
      )}
    </>
  )
}

const shownIs = (deck: Deck, f: AdminFlag) => {
  const now = shownOf(deck, f.noteId, f.cardKind)
  return !!now && shownText(now) === f.shown
}

function Phrase({ p, decks, clearPhone }: { p: PhraseFlags; decks: Decks; clearPhone: (f: AdminFlag) => void }) {
  const [open, setOpen] = useState(false)
  const said = p.flags.filter((f) => f.text || f.suggestion)
  const shown = open ? said : said.slice(0, 2)
  const kinds = new Map<FlagKind, number>()
  for (const f of p.flags) kinds.set(f.kind, (kinds.get(f.kind) ?? 0) + 1)
  // Any deck: a woman flags a phrase in hers.
  const versions = Object.values(decks).map((d) => d?.version)
  /** What they saw, if no deck says it like that now. */
  const before = (f: AdminFlag) =>
    f.shown && versions.length > 0 && !Object.values(decks).some((d) => d && shownIs(d, f)) ? f.shown : null
  const changed = versions.length > 0 && p.flags.every((f) => (f.shown ? before(f) : f.deckVersion && !versions.includes(f.deckVersion)))
  const sides = [...new Set(p.flags.map((f) => f.cardKind).filter(Boolean))]
  return (
    <>
      <CardLabel decks={decks} id={`${p.noteId}:${sides.length === 1 ? sides[0] : ''}`} />
      <div className="mt-1 text-[12px] font-semibold text-muted">
        {[...kinds].map(([k, n]) => `${KIND[k]}${p.flags.length > 1 ? ` ${n.toLocaleString()}` : ''}`).join(' · ')}
        {changed && ' · changed since'}
      </div>
      {shown.map((f) => (
        <div key={f.id} className="mt-2 border-l-2 border-line pl-3">
          {before(f) && <p className="whitespace-pre-line break-words text-muted">They saw: {before(f)}</p>}
          {f.text && <p className="whitespace-pre-wrap break-words">{f.text}</p>}
          {f.suggestion && <p className="break-words">Say instead: {f.suggestion}</p>}
          <Translate text={[f.text, f.suggestion].filter(Boolean).join('\n')} />
          <From f={f} clearPhone={clearPhone} />
        </div>
      ))}
      {!said.length && <From f={p.flags[0]} clearPhone={clearPhone} />}
      {said.length > 2 && (
        <More open={open} setOpen={setOpen}>
          {`${(said.length - 2).toLocaleString()} more comment${said.length > 3 ? 's' : ''}`}
        </More>
      )}
    </>
  )
}

/** `onCount` gets the change in open ones, so the page's number follows without loading everything again. */
export function Inbox({ view, decks, onCount }: { view: View; decks: Decks; onCount: (change: number) => void }) {
  const [flags, setFlags] = useState<AdminFlag[] | null>(null)
  const [older, setOlder] = useState(false)
  const [part, setPart] = useState<Part | null>(null)
  const [limit, setLimit] = useState(SHOWN)
  const [selected, setSelected] = useState<ReadonlySet<string> | null>(null)
  const [undo, setUndo] = useState<FlagsCleared | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(
    (before?: string) =>
      api<AdminFlag[]>(`/api/admin/flags${before ? `?before=${encodeURIComponent(before)}` : ''}`).then((page) => {
        setFlags((f) => (before ? [...(f ?? []), ...page] : page))
        setOlder(page.length === PAGE)
      }),
    [],
  )
  useEffect(() => {
    load().catch((e: unknown) => setError(errText(e)))
  }, [load])

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await work()
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(false)
    }
  }

  const clearWith = async (body: { ids: string[] } | { sameDevice: string }) => {
    if (busy) return
    await run(async () => {
      const res = await api<FlagsCleared>('/api/admin/flags/clear', { body })
      setUndo(res)
      setSelected(null)
      onCount(-res.cleared)
      if ('ids' in body) {
        const gone = new Set(body.ids)
        setFlags((f) => f?.filter((x) => !gone.has(x.id)) ?? null)
      } else await load()
      await new Promise((r) => setTimeout(r, DOUBLE_TAP_MS)) // still `busy`
    })
  }
  const clear = (list: AdminFlag[]) => void clearWith({ ids: list.map((f) => f.id) })
  const clearPhone = (f: AdminFlag) => void clearWith({ sameDevice: f.id })
  const restore = () =>
    void run(async () => {
      const { restored } = await api<{ restored: number }>('/api/admin/flags/restore', { body: { at: undo!.at } })
      setUndo(null)
      onCount(restored)
      await load()
    })

  const inbox = useMemo(() => sortInbox((flags ?? []).filter((f) => view === 'both' || appOf(f) === view)), [flags, view])
  // The first part that has something, until he picks one.
  const shown: Part = part ?? (inbox.messages.length ? 'messages' : inbox.phrases.length ? 'phrases' : inbox.wished.length ? 'wished' : 'messages')
  const groups: AdminFlag[][] = shown === 'messages' ? inbox.messages : inbox[shown].map((g) => g.flags)
  const toggle = (list: AdminFlag[]) =>
    setSelected((s) => {
      const next = new Set(s)
      const on = list.every((f) => next.has(f.id))
      for (const f of list) {
        if (on) next.delete(f.id)
        else next.add(f.id)
      }
      return next
    })
  const row = { selecting: !!selected, selected: selected ?? new Set<string>(), toggle, clear, busy }
  const change = (p: Part) => {
    setPart(p)
    setSelected(null)
    setLimit(SHOWN)
  }

  return (
    <Panel
      title="Inbox"
      id="inbox"
      action={
        groups.length > 1 && (
          <Button size="sm" variant="ghost" onClick={() => setSelected(selected ? null : new Set())}>
            {selected ? 'Cancel' : 'Select'}
          </Button>
        )
      }
    >
      <Segmented
        label="Part of the inbox"
        value={shown}
        onChange={change}
        className="flex w-full [&>button]:px-1.5"
        options={[
          { value: 'messages', label: `Messages ${inbox.messages.length || ''}`.trim() },
          { value: 'phrases', label: `Phrases ${inbox.phrases.length || ''}`.trim() },
          { value: 'wished', label: `Wishes ${inbox.wished.length || ''}`.trim() },
        ]}
      />
      {error && (
        <p role="alert" className="mt-3 text-[14px] text-again">
          {error}
        </p>
      )}
      {undo && (
        <div role="status" className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-surface-2 py-1 pl-4 pr-1 text-[14px]">
          {undo.cleared.toLocaleString()} cleared.
          <Button size="sm" variant="ghost" disabled={busy} onClick={restore}>
            Undo
          </Button>
        </div>
      )}
      {selected && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setSelected(new Set(selected.size ? [] : groups.flat().map((f) => f.id)))}>
            {selected.size ? 'Select none' : 'Select all'}
          </Button>
          <Button size="sm" disabled={!selected.size} loading={busy} onClick={() => void clearWith({ ids: [...selected] })}>
            Clear {selected.size.toLocaleString()}
          </Button>
        </div>
      )}
      {!flags ? (
        !error && <p className="mt-4 text-[14px] text-muted">Loading…</p>
      ) : !groups.length ? (
        <p className="mt-4 text-[14px] text-muted">{shown === 'messages' ? 'No messages.' : shown === 'phrases' ? 'No flags. Nothing to fix.' : 'No wishes.'}</p>
      ) : (
        <ul className="mt-1 divide-y divide-line">
          {shown === 'messages' &&
            inbox.messages.slice(0, limit).map((list) => (
              <Row key={list[0].id} {...row} flags={list} label={(list[0].text ?? 'message').slice(0, 60)} done="Done">
                <Message list={list} app={view === 'both' ? `${APP_NAMES[appOf(list[0])]} · ` : ''} clearPhone={clearPhone} />
              </Row>
            ))}
          {shown === 'phrases' &&
            inbox.phrases.slice(0, limit).map((p) => (
              <Row key={p.noteId} {...row} flags={p.flags} label={p.noteId} done="Fixed">
                <Phrase p={p} decks={decks} clearPhone={clearPhone} />
              </Row>
            ))}
          {shown === 'wished' &&
            inbox.wished.slice(0, limit).map((w) => (
              <Row key={w.flags[0].id} {...row} flags={w.flags} label={w.text} done="Done">
                <span className="break-words font-semibold">{w.text}</span>
                {w.flags.length > 1 && <span className="ml-2 font-semibold tabular-nums text-muted">{w.flags.length.toLocaleString()}×</span>}{' '}
                <Translate text={w.text} />
                <From f={w.flags[0]} clearPhone={clearPhone}>
                  {view === 'both' && `${APP_NAMES[appOf(w.flags[0])]} · `}
                </From>
              </Row>
            ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2 empty:hidden">
        {groups.length > limit && (
          <Button size="sm" variant="secondary" className="mt-2" onClick={() => setLimit(limit + 100)}>
            Show more
          </Button>
        )}
        {older && (
          <Button size="sm" variant="secondary" className="mt-2" loading={busy} onClick={() => void run(() => load(flags!.at(-1)!.id))}>
            Load older ones
          </Button>
        )}
      </div>
      {shown === 'wished' && groups.length > 0 && <Note>What people searched for, didn’t find, and asked for.</Note>}
    </Panel>
  )
}
