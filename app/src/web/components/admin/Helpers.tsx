// The people who check phrases on /help without an account (decisions/0022): how many, and for the busiest,
// "Trust" (you know them by now: their Right is enough, and the link can record too) and "Switch off" (their
// answers stop counting). English only, like the rest of /admin.
import { useCallback, useEffect, useState } from 'react'
import type { RecordVoice } from '@shared/api'
import type { AdminHelpers } from '@shared/checks'
import { api } from '../../lib/api'
import { Button } from '../ui/Button'
import { Segmented } from '../ui/Segmented'
import { ago } from '../ui/format'
import { Note, Panel } from './bits'

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e))

function Row({ h, onDone }: { h: AdminHelpers['list'][number]; onDone: () => void }) {
  const [doing, setDoing] = useState<'trust' | 'off' | null>(null)
  const [name, setName] = useState(h.thanks ?? '')
  const [voice, setVoice] = useState<RecordVoice>('f')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const label = h.thanks || `Helper ${h.id.slice(0, 3)}`
  const run = async (url: string, body: object) => {
    setBusy(true)
    setError(null)
    try {
      await api(url, { body })
      onDone()
    } catch (e) {
      setError(errText(e))
      setBusy(false)
    }
  }
  return (
    <li className="py-3 text-[14px]" aria-label={label}>
      <div className="break-words font-semibold">{label}</div>
      <div className="tabular-nums text-muted">
        {h.checks.ok.toLocaleString()} right · {h.checks.change.toLocaleString()} differently · {h.checks.unsure.toLocaleString()} not sure
        {h.checks.lastAt && ` · ${ago(h.checks.lastAt)}`}
      </div>
      {doing === null && (
        <div className="mt-1 flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => setDoing('trust')}>
            Trust
          </Button>
          <Button size="sm" variant="ghost" className="text-again" onClick={() => setDoing('off')}>
            Switch off
          </Button>
        </div>
      )}
      {doing === 'trust' && (
        <form
          className="mt-2 flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void run(`/api/admin/helpers/${encodeURIComponent(h.id)}/trust`, { name: name.trim(), voice })
          }}
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            aria-label="Name"
            placeholder="Their name"
            autoComplete="off"
            className="w-full rounded-2xl bg-surface-2 px-4 py-3 text-[16px] placeholder:text-faint"
          />
          <Segmented<RecordVoice>
            label="Voice"
            value={voice}
            onChange={setVoice}
            className="w-full"
            options={[
              { value: 'f', label: '♀ Woman' },
              { value: 'm', label: '♂ Man' },
            ]}
          />
          <p className="text-[12px] text-muted">For somebody you know. One Right from them settles a phrase, and they move to the recorders, whose links can record too.</p>
          <div className="flex gap-2">
            <Button size="sm" type="submit" loading={busy} disabled={!name.trim()}>
              Trust them
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDoing(null)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      {doing === 'off' && (
        <div className="mt-1 flex flex-wrap items-center gap-2" role="group" aria-label="Confirm switching off">
          <Button size="sm" variant="danger" loading={busy} onClick={() => void run(`/api/admin/recorders/${encodeURIComponent(h.id)}/revoke`, {})}>
            Yes, drop their answers
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDoing(null)}>
            Cancel
          </Button>
        </div>
      )}
      {error && <p className="mt-1 text-again">{error}</p>}
    </li>
  )
}

export function Helpers() {
  const [data, setData] = useState<AdminHelpers | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const load = useCallback(() => {
    api<AdminHelpers>('/api/admin/helpers').then(
      (d) => {
        setData(d)
        setError(null)
      },
      (e: unknown) => setError(errText(e)),
    )
  }, [])
  useEffect(load, [load])
  return (
    <Panel title="Helpers on /help">
      {error ? (
        <p className="text-[14px] text-again">{error}</p>
      ) : !data ? (
        <p className="text-[14px] text-muted">Loading…</p>
      ) : !data.people ? (
        <p className="text-[14px] text-muted">Nobody yet. Anybody who speaks Khmer can check phrases at /help, without an account.</p>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <p className="flex-1 text-[14px] tabular-nums">
              {data.people.toLocaleString()} {data.people === 1 ? 'person' : 'people'}, {data.answers.toLocaleString()} {data.answers === 1 ? 'answer' : 'answers'}
            </p>
            <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              {open ? 'Hide' : 'Show'}
            </Button>
          </div>
          {open && (
            <>
              <ul className="mt-2 -mb-3 divide-y divide-line">
                {data.list.map((h) => (
                  <Row key={h.id} h={h} onDone={load} />
                ))}
              </ul>
              {data.people > data.list.length && <Note>The {data.list.length} with the most answers.</Note>}
            </>
          )}
        </>
      )}
    </Panel>
  )
}
