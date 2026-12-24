// Record mode, the maintainer's side (/admin): invite native speakers to check or record the deck from a private
// link, see who recorded what, listen to clips and reject bad ones, read why items were skipped
// (that's native-speaker feedback on the content), and see how much of the deck has a real voice.
// The admin page is English-only, like the rest of /admin.
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, Copy, Share2 } from 'lucide-react'
import { normKey, type AdminRecorder, type AdminRecording, type RecordingStatus, type RecordVoice } from '@shared/api'
import type { Deck } from '@shared/content'
import { copyText } from '../../lib/share'
import { buildRecordQueue, type RecordBatch, type RecordItem } from '../../lib/recordQueue'
import { api } from '../../lib/api'
import { cn } from '../../lib/cn'
import { Button } from '../ui/Button'
import { Card, SectionTitle } from '../ui/Card'
import { RoundPlay } from '../ui/PlayButton'
import { Segmented } from '../ui/Segmented'
import { ago, shortDate } from '../ui/format'
import { Translate } from './bits'

type Voice = RecordVoice
type ClipStatus = RecordingStatus
type AdminClip = AdminRecording

const VOICE: Record<Voice, string> = { f: 'Woman', m: 'Man' }
const STATUS_LABEL: Record<ClipStatus, string> = { ok: 'Kept', skipped: 'Skipped', rejected: 'Rejected' }
const SKIP_REASONS: Record<string, string> = {
  unnatural: 'Nobody says it like this',
  wrong: 'The Khmer is wrong',
  'other-gender': 'Only the other gender says this',
  'rather-not': 'They’d rather not say it',
  other: 'Other',
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** The message to paste into a chat with the recorder (Khmer first: they're Khmer speakers). */
export const inviteMessage = (link: string) =>
  `សួស្តី! នេះជាតំណសម្រាប់ជួយកម្មវិធី Say Khmer៖\n${link}\nបើកក្នុងទូរសព្ទ ដើម្បីពិនិត្យឃ្លាខ្លីៗ ឬថតសំឡេង។ បើថត សូមនៅកន្លែងស្ងាត់។ អ្នកណាក៏អាចឮសំឡេងអ្នកក្នុងកម្មវិធី តែមិនឃើញឈ្មោះអ្នកទេ។ អរគុណច្រើន!\n\n` +
  `Hi! Here's the link to help with our app, Say Khmer: ${link}\nOpen it on your phone to check short phrases or record your voice. To record, go somewhere quiet. Anyone can hear your voice in the app, but nobody sees your name. Thank you!`

/** A skip's reason as the server stores it: "unnatural" or "unnatural: the recorder's note". */
export function parseSkip(raw: string | null): { reason: string; note: string } {
  if (!raw) return { reason: '', note: '' }
  const s = raw.trim()
  const m = /^(unnatural|wrong|other-gender|rather-not|other)\b[\s:–—-]*([\s\S]*)$/.exec(s)
  return m ? { reason: m[1], note: m[2].trim() } : { reason: '', note: s }
}

// ---------------------------------------------------------------- the deck: labels and coverage

type Batch = RecordBatch
type Item = Pick<RecordItem, 'key' | 'km' | 'r' | 'meaning' | 'batch'>
const BATCHES: { id: Batch; label: string }[] = [
  { id: 'sounds', label: 'Sounds words' },
  { id: 'phrases', label: 'Phrases' },
  { id: 'talk', label: 'Dialogue lines' },
  { id: 'words', label: 'Other words' },
  { id: 'adult', label: 'Bedroom and swearing' },
]

/** Everything that can be recorded: the recorders' own queue with every part, so coverage counts the same items. */
export const recordItems = (deck: Deck, voice?: Voice): Item[] => buildRecordQueue(deck, voice, true)

// ---------------------------------------------------------------- small pieces

function Panel({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  const id = useId()
  return (
    <section aria-labelledby={id}>
      <SectionTitle id={id} action={action}>
        {title}
      </SectionTitle>
      <Card className={cn('p-4', className)}>{children}</Card>
    </section>
  )
}

const field = 'w-full rounded-2xl bg-surface-2 px-4 py-3 text-[16px] placeholder:text-faint'

/** A Copy button that says "Copied" for a moment. */
function CopyButton({ text, label, size = 'sm', variant = 'secondary' }: { text: string; label: string; size?: 'sm' | 'md'; variant?: 'primary' | 'secondary' }) {
  const [done, setDone] = useState<'ok' | 'fail' | null>(null)
  useEffect(() => {
    if (!done) return
    const t = setTimeout(() => setDone(null), 1800)
    return () => clearTimeout(t)
  }, [done])
  return (
    <Button
      size={size}
      variant={variant}
      icon={done === 'ok' ? <Check size={16} /> : <Copy size={16} />}
      onClick={() => void copyText(text).then((ok) => setDone(ok ? 'ok' : 'fail'))}
      aria-live="polite"
    >
      {done === 'ok' ? 'Copied' : done === 'fail' ? 'Can’t copy' : label}
    </Button>
  )
}

const canShare = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function'

function ShareButton({ link, name, size = 'sm' }: { link: string; name: string; size?: 'sm' | 'md' }) {
  if (!canShare()) return null
  return (
    <Button
      size={size}
      variant="secondary"
      icon={<Share2 size={16} />}
      onClick={() => {
        // The message already carries the link: sharing both would paste it twice in most apps.
        navigator.share({ title: `Help with Say Khmer (${name})`, text: inviteMessage(link) }).catch(() => {})
      }}
    >
      Share
    </Button>
  )
}

function VoiceBadge({ voice }: { voice: Voice }) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[12px] font-semibold', voice === 'f' ? 'bg-easy-soft text-easy' : 'bg-good-soft text-good')}>
      {voice === 'f' ? '♀' : '♂'} {VOICE[voice]}
    </span>
  )
}

/** One shared <audio> for the clip list, so starting one clip stops the last. */
function useClipPlayer() {
  const ref = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  useEffect(() => () => ref.current?.pause(), [])
  const play = (id: string, url: string) => {
    const a = (ref.current ??= new Audio())
    if (playing === id) {
      a.pause()
      setPlaying(null)
      return
    }
    a.pause()
    a.src = url
    a.onended = () => setPlaying(null)
    a.onerror = () => {
      setPlaying(null)
      setFailed(id)
    }
    setFailed(null)
    setPlaying(id)
    a.play().catch(() => {
      setPlaying(null)
      setFailed(id)
    })
  }
  return { playing, failed, play }
}

const clipId = (c: Pick<AdminClip, 'recorderId' | 'key'>) => `${c.recorderId}/${c.key}`
const audioPath = (c: AdminClip) =>
  `/api/admin/recordings/${encodeURIComponent(c.recorderId)}/${encodeURIComponent(c.key)}/audio?v=${c.updatedAt}`

// ---------------------------------------------------------------- new recorder + invite

function Invite({ recorder, onDone }: { recorder: AdminRecorder; onDone?: () => void }) {
  const msg = inviteMessage(recorder.link)
  return (
    <div className="rounded-2xl border border-accent/40 bg-accent-soft/50 p-4" role="group" aria-label={`Invite ${recorder.name}`}>
      <div className="flex items-center gap-2 text-[15px] font-semibold">
        Link for {recorder.name} <VoiceBadge voice={recorder.voice} />
      </div>
      <p className="mt-1 text-[13px] text-muted">Send it privately: anyone with this link can check and record as {recorder.name}.</p>
      <input
        readOnly
        value={recorder.link}
        aria-label="Private link"
        onFocus={(e) => e.currentTarget.select()}
        className="mt-3 w-full truncate rounded-xl bg-surface px-3 py-2.5 font-mono text-[13px]"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <CopyButton text={recorder.link} label="Copy link" variant="primary" />
        <ShareButton link={recorder.link} name={recorder.name} />
      </div>
      <div className="mt-4 text-[12px] font-semibold uppercase tracking-wide text-muted">Message to paste</div>
      <pre className="mt-1.5 whitespace-pre-wrap break-words rounded-xl bg-surface px-3 py-2.5 font-sans text-[13px] leading-relaxed">{msg}</pre>
      <div className="mt-3 flex flex-wrap gap-2">
        <CopyButton text={msg} label="Copy message" />
        {onDone && (
          <Button size="sm" variant="ghost" onClick={onDone}>
            Done
          </Button>
        )}
      </div>
    </div>
  )
}

function NewRecorder({ onCreated }: { onCreated: (r: AdminRecorder) => void }) {
  const [name, setName] = useState('')
  const [voice, setVoice] = useState<Voice>('f')
  const [adult, setAdult] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = async () => {
    const n = name.trim()
    if (!n) return
    setBusy(true)
    setError(null)
    try {
      const r = await api<AdminRecorder>('/api/admin/recorders', { body: { name: n, voice, adult } })
      setName('')
      onCreated(r)
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium text-muted">Recorder’s name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Sreyneang" autoComplete="off" className={field} />
      </label>
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium text-muted">Voice</span>
        <Segmented<Voice>
          label="Voice"
          value={voice}
          onChange={setVoice}
          options={[
            { value: 'f', label: '♀ Woman' },
            { value: 'm', label: '♂ Man' },
          ]}
          className="w-full"
        />
        <span className="text-[12px] text-muted">Their clips replace the {voice === 'f' ? 'female (Sreymom)' : 'male (Piseth)'} computer voice.</span>
      </div>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
        <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-accent" />
        <span className="text-[14px]">
          Also ask for bedroom talk and swearing
          <span className="block text-[12px] text-muted">They come last, as a part of their own. Ask the person first.</span>
        </span>
      </label>
      {error && <p className="text-[14px] text-again">{error}</p>}
      <Button type="submit" block loading={busy} disabled={!name.trim()}>
        Create link
      </Button>
    </form>
  )
}

// ---------------------------------------------------------------- recorder list

function RecorderRow({ r, onChanged }: { r: AdminRecorder; onChanged: () => void }) {
  const [confirming, setConfirming] = useState<'revoke' | 'take-out' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await api(`/api/admin/recorders/${encodeURIComponent(r.id)}/${confirming}`, { body: {} })
      setConfirming(null)
      onChanged()
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(false)
    }
  }
  const revoked = r.revokedAt !== null && r.revokedAt !== undefined
  const checked = r.checks.ok + r.checks.change
  const lastAt = Math.max(r.lastAt ?? 0, r.checks.lastAt ?? 0)
  return (
    <li className={cn('py-3', revoked && !r.takenOutAt && 'opacity-60')} aria-label={r.name}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-[16px] font-semibold">{r.name}</span>
        <VoiceBadge voice={r.voice} />
        {r.adult && <span className="text-[12px] text-muted">+ bedroom and swearing</span>}
        {revoked && (
          <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[12px] font-semibold text-muted">
            {r.takenOutAt ? `Voice taken out ${shortDate(r.takenOutAt)}` : `Revoked ${shortDate(r.revokedAt!)}`}
          </span>
        )}
      </div>
      <div className="mt-1 text-[14px] tabular-nums">
        <span className="font-semibold text-good">{r.counts.ok.toLocaleString()} kept</span>
        <span className="text-muted"> · {r.counts.skipped.toLocaleString()} skipped · {r.counts.rejected.toLocaleString()} rejected</span>
      </div>
      {r.checks.lastAt && (
        <div className="mt-0.5 text-[14px] tabular-nums">
          <span className="font-semibold text-good">{checked.toLocaleString()} checked</span>
          <span className="text-muted">
            {' '}
            · {r.checks.change.toLocaleString()} said differently · {r.checks.unsure.toLocaleString()} not sure
          </span>
        </div>
      )}
      {(lastAt > 0 || !r.takenOutAt) && (
        <div className="text-[13px] text-muted">{lastAt ? `Last here ${ago(lastAt)}` : `Not started yet · link made ${ago(r.createdAt)}`}</div>
      )}
      {r.consent && <div className="text-[13px] text-muted">Agreed {shortDate(r.consent.at)} to the text of {r.consent.version}</div>}
      {r.takenOutAt && <p className="mt-1 text-[13px]">It’s out of the app once you have run deploy/recordings.sh, built the decks and deployed.</p>}
      {error && <p className="mt-1 text-[14px] text-again">{error}</p>}
      {confirming ? (
        <div className="mt-2" role="group" aria-label={confirming === 'revoke' ? 'Confirm revoke' : 'Confirm taking the voice out'} aria-describedby={`ask-${r.id}`}>
          <p id={`ask-${r.id}`} className="mb-2 text-[13px]">
            {confirming === 'revoke'
              ? 'The link stops working. Clips already kept stay in the deck, and what they checked counts.'
              : `Every recording of ${r.name} is deleted from the server for good, and their link stops. What they said about the phrases stays. Then run deploy/recordings.sh, build the decks and deploy: only that takes it out of the app.`}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="danger" loading={busy} onClick={() => void confirm()}>
              {confirming === 'revoke' ? 'Yes, revoke' : 'Yes, take it out'}
            </Button>
            <Button size="sm" variant="ghost" autoFocus onClick={() => setConfirming(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
          {!revoked && (
            <>
              <CopyButton text={r.link} label="Copy link" />
              <Button size="sm" variant="ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
                {open ? 'Hide message' : 'Message'}
              </Button>
              <Button size="sm" variant="ghost" className="text-again" onClick={() => setConfirming('revoke')}>
                Revoke
              </Button>
            </>
          )}
          {r.lastAt && !r.takenOutAt && (
            <Button size="sm" variant="ghost" className="text-again" onClick={() => setConfirming('take-out')}>
              Take this voice out
            </Button>
          )}
        </div>
      )}
      {open && !revoked && (
        <div className="mt-3">
          <Invite recorder={r} />
        </div>
      )}
    </li>
  )
}

// ---------------------------------------------------------------- coverage

function Coverage({ items, okByVoice, loading }: { items: Record<Voice, Item[]>; okByVoice: Record<Voice, Set<string>> | null; loading: boolean }) {
  // Each voice is asked for what the app plays in it (no male replies for a woman), so each has its own total.
  const rows = BATCHES.map((b) => {
    const keys = (v: Voice) => items[v].filter((i) => i.batch === b.id).map((i) => i.key)
    const f = keys('f')
    const m = keys('m')
    const done = (v: Voice, ks: string[]) => (okByVoice ? ks.filter((k) => okByVoice[v].has(k)).length : 0)
    return { ...b, total: Math.max(f.length, m.length), totals: { f: f.length, m: m.length }, f: done('f', f), m: done('m', m) }
  }).filter((r) => r.total)
  if (!items.f.length && !items.m.length) return <p className="text-[14px] text-muted">Loading the deck…</p>
  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-3 text-[14px]">
        {rows.map((r) => (
          <div key={r.id} className="contents">
            <div className="min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-medium">{r.label}</span>
                <span className="text-[12px] text-muted tabular-nums">{r.total.toLocaleString()}</span>
              </div>
              {(['f', 'm'] as const).map((v) => (
                <div key={v} className="mt-1 flex items-center gap-2" aria-label={`${r.label}, ${VOICE[v].toLowerCase()}: ${r[v]} of ${r.totals[v]}`}>
                  <span aria-hidden className="w-4 shrink-0 text-center text-[12px] text-muted">
                    {v === 'f' ? '♀' : '♂'}
                  </span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                    <span className={cn('block h-full rounded-full', v === 'f' ? 'bg-easy' : 'bg-good')} style={{ width: `${r.totals[v] ? (100 * r[v]) / r.totals[v] : 0}%` }} />
                  </span>
                </div>
              ))}
            </div>
            <div className="self-end text-right text-[13px] tabular-nums leading-[1.55]">
              <div>{r.f.toLocaleString()}</div>
              <div>{r.m.toLocaleString()}</div>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[13px] text-muted">
        {loading ? 'Counting clips…' : 'Kept clips per voice, from every recorder (revoked ones too). The build uses them instead of the computer voice after recordings.sh pulls them.'}
      </p>
    </div>
  )
}

// ---------------------------------------------------------------- recent clips

const PAGE = 30
type StatusFilter = 'all' | ClipStatus

function ClipRow({ c, item, player, onStatus }: { c: AdminClip; item?: Item; player: ReturnType<typeof useClipPlayer>; onStatus: (c: AdminClip, s: 'ok' | 'rejected') => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const id = clipId(c)
  const skip = c.status === 'skipped' ? parseSkip(c.reason) : null
  return (
    <li className={cn('flex items-start gap-3 py-3', c.status === 'rejected' && 'opacity-70')} aria-label={c.km}>
      {c.status === 'skipped' ? (
        <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-hard-soft text-[18px]">
          ⏭
        </span>
      ) : (
        <RoundPlay size="md" variant={c.status === 'ok' ? 'accent' : 'soft'} label={`Play ${c.recorderName}’s clip`} playing={player.playing === id} onPlay={() => player.play(id, audioPath(c))} />
      )}
      <div className="min-w-0 flex-1">
        <div lang="km" className={cn('text-[19px] leading-snug break-words', c.status === 'rejected' && 'line-through decoration-again/60')}>
          {c.km}
        </div>
        {item && (item.r || item.meaning) && (
          <div className="text-[14px]">
            {item.r && <span className="font-semibold text-accent">{item.r}</span>}
            {item.r && item.meaning && <span className="text-muted"> · </span>}
            {item.meaning && <span className="text-muted">{item.meaning}</span>}
          </div>
        )}
        {skip && (
          <div className="mt-2 rounded-xl border border-hard/40 bg-hard-soft px-3 py-2 text-[14px]">
            <div className="font-semibold">Skipped: {SKIP_REASONS[skip.reason] ?? (skip.reason || 'no reason given')}</div>
            {skip.note && (
              <p lang="km" className="mt-0.5 whitespace-pre-wrap break-words">
                “{skip.note}”
              </p>
            )}
            <Translate text={skip.note} />
          </div>
        )}
        <div className="mt-1 text-[12px] text-muted">
          <span className={cn('font-semibold', c.status === 'ok' ? 'text-good' : c.status === 'rejected' ? 'text-again' : 'text-hard')}>{STATUS_LABEL[c.status]}</span> · {c.recorderName} ·{' '}
          {VOICE[c.voice].toLowerCase()}
          {c.ms ? ` · ${(c.ms / 1000).toFixed(1)} s` : ''} · {ago(c.updatedAt)}
          {player.failed === id && <span className="text-again"> · couldn’t play</span>}
        </div>
      </div>
      {c.status !== 'skipped' && (
        <Button
          size="sm"
          variant={c.status === 'ok' ? 'ghost' : 'secondary'}
          className={c.status === 'ok' ? 'text-again' : undefined}
          loading={busy}
          onClick={() => {
            setBusy(true)
            void onStatus(c, c.status === 'ok' ? 'rejected' : 'ok').finally(() => setBusy(false))
          }}
        >
          {c.status === 'ok' ? 'Reject' : 'Restore'}
        </Button>
      )}
    </li>
  )
}

function Clips({ recorders, items, onChanged }: { recorders: AdminRecorder[]; items: Map<string, Item>; onChanged: () => void }) {
  const [recorder, setRecorder] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [clips, setClips] = useState<AdminClip[] | null>(null)
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const player = useClipPlayer()
  const reqRef = useRef(0)

  const fetchPage = useCallback(
    async (before?: number) => {
      const q = new URLSearchParams({ limit: String(PAGE) })
      if (recorder) q.set('recorder', recorder)
      if (status !== 'all') q.set('status', status)
      if (before !== undefined) q.set('before', String(before))
      return api<AdminClip[]>(`/api/admin/recordings?${q}`)
    },
    [recorder, status],
  )

  const reload = useCallback(() => {
    const req = ++reqRef.current
    setLoading(true)
    setError(null)
    fetchPage()
      .then(
        (page) => {
          if (req !== reqRef.current) return
          setClips(page)
          setMore(page.length >= PAGE)
        },
        (e: unknown) => req === reqRef.current && setError(errText(e)),
      )
      .finally(() => req === reqRef.current && setLoading(false))
  }, [fetchPage])
  useEffect(reload, [reload])

  const loadMore = () => {
    const last = clips?.at(-1)
    if (!last) return
    const req = ++reqRef.current
    setLoading(true)
    fetchPage(last.updatedAt)
      .then(
        (page) => {
          if (req !== reqRef.current) return
          const have = new Set(clips!.map(clipId))
          setClips((cs) => [...(cs ?? []), ...page.filter((c) => !have.has(clipId(c)))])
          setMore(page.length >= PAGE)
        },
        (e: unknown) => req === reqRef.current && setError(errText(e)),
      )
      .finally(() => req === reqRef.current && setLoading(false))
  }

  const setClipStatus = async (c: AdminClip, s: 'ok' | 'rejected') => {
    try {
      await api(`/api/admin/recordings/${encodeURIComponent(c.recorderId)}/${encodeURIComponent(c.key)}/status`, { body: { status: s } })
      setClips((cs) => cs?.map((x) => (clipId(x) === clipId(c) ? { ...x, status: s } : x)) ?? null)
      onChanged()
    } catch (e) {
      setError(errText(e))
    }
  }

  const title = status === 'skipped' ? 'Skipped items' : 'Recent clips'
  return (
    <Panel
      title={title}
      action={
        <Button size="sm" variant="ghost" onClick={reload} disabled={loading}>
          Refresh
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <select
          aria-label="Recorder"
          value={recorder}
          onChange={(e) => setRecorder(e.target.value)}
          className="h-11 w-full rounded-full bg-surface-2 px-4 text-[15px]"
        >
          <option value="">All recorders</option>
          {recorders.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} ({VOICE[r.voice].toLowerCase()})
            </option>
          ))}
        </select>
        <Segmented<StatusFilter>
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: 'All' },
            { value: 'ok', label: 'Kept' },
            { value: 'skipped', label: 'Skipped' },
            { value: 'rejected', label: 'Rejected' },
          ]}
          className="w-full"
        />
      </div>
      {error && <p className="mt-3 text-[14px] text-again">{error}</p>}
      {!clips ? (
        <p className="mt-4 text-[14px] text-muted">Loading…</p>
      ) : !clips.length ? (
        <p className="mt-4 text-[14px] text-muted">
          {status === 'skipped' ? 'Nothing skipped. No complaints about the content yet.' : status === 'all' && !recorder ? 'No clips yet. They show up here as soon as someone keeps one.' : 'Nothing here.'}
        </p>
      ) : (
        <>
          <ul className="mt-3 -mb-3 divide-y divide-line" aria-label="Clips">
            {clips.map((c) => (
              <ClipRow key={clipId(c)} c={c} item={items.get(c.key)} player={player} onStatus={setClipStatus} />
            ))}
          </ul>
          {more && (
            <Button block variant="secondary" className="mt-4" loading={loading} onClick={loadMore}>
              Load more
            </Button>
          )}
        </>
      )}
    </Panel>
  )
}

// ---------------------------------------------------------------- the section

/** Every kept clip's key per voice, paged through the recent-clips endpoint (coverage). */
async function keptKeys(): Promise<Record<Voice, Set<string>>> {
  const out: Record<Voice, Set<string>> = { f: new Set(), m: new Set() }
  let before: number | undefined
  for (let i = 0; i < 60; i++) {
    const q = new URLSearchParams({ status: 'ok', limit: '500' })
    if (before !== undefined) q.set('before', String(before))
    const page = await api<AdminClip[]>(`/api/admin/recordings?${q}`)
    if (!page.length) break
    for (const c of page) if (c.status === 'ok') out[c.voice]?.add(c.key)
    const oldest = Math.min(...page.map((c) => c.updatedAt))
    if (before !== undefined && oldest >= before) break // the server ignored `before`: don't loop forever
    before = oldest
  }
  return out
}

export function Recordings({ deck }: { deck: Deck | null }) {
  const [recorders, setRecorders] = useState<AdminRecorder[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<AdminRecorder | null>(null)
  const [adding, setAdding] = useState(false)
  const [kept, setKept] = useState<Record<Voice, Set<string>> | null>(null)
  const [counting, setCounting] = useState(false)

  const items = useMemo(() => (deck ? recordItems(deck) : []), [deck])
  const byVoice = useMemo(() => ({ f: deck ? recordItems(deck, 'f') : [], m: deck ? recordItems(deck, 'm') : [] }), [deck])
  const byKey = useMemo(() => {
    const m = new Map(items.map((i) => [i.key, i]))
    // Drill prices aren't in the queue but can be recorded one day: label them too.
    for (const p of deck?.drill?.prices ?? []) if (!m.has(normKey(p.km))) m.set(normKey(p.km), { key: normKey(p.km), km: p.km, r: p.r, meaning: p.display, batch: 'words' })
    return m
  }, [items, deck])

  const loadRecorders = useCallback(() => {
    api<AdminRecorder[]>('/api/admin/recorders').then(
      (r) => {
        setRecorders(r)
        setError(null)
      },
      (e: unknown) => setError(errText(e)),
    )
  }, [])
  const loadCoverage = useCallback(() => {
    setCounting(true)
    keptKeys()
      .then(setKept, () => {})
      .finally(() => setCounting(false))
  }, [])
  useEffect(() => {
    loadRecorders()
    loadCoverage()
  }, [loadRecorders, loadCoverage])

  const changed = () => {
    loadRecorders()
    loadCoverage()
  }

  const active = recorders?.filter((r) => !r.revokedAt) ?? []
  const revoked = recorders?.filter((r) => r.revokedAt) ?? []
  const totals = (recorders ?? []).reduce((a, r) => ({ ok: a.ok + r.counts.ok, skipped: a.skipped + r.counts.skipped }), { ok: 0, skipped: 0 })

  return (
    <>
      <Panel title={recorders ? `Recorders (${active.length})` : 'Recorders'}>
        <p className="-mt-0.5 mb-4 text-[14px] text-muted">
          Khmer speakers check the phrases of both apps, or record Say Khmer’s, on their phone from a private link. {recorders && `${totals.ok.toLocaleString()} ${totals.ok === 1 ? 'clip' : 'clips'} kept, ${totals.skipped.toLocaleString()} ${totals.skipped === 1 ? 'item' : 'items'} skipped so far.`}
        </p>
        {error && <p className="mb-3 text-[14px] text-again">{error}</p>}
        {created ? (
          <Invite
            recorder={created}
            onDone={() => {
              setCreated(null)
              setAdding(false)
            }}
          />
        ) : adding || (recorders && !recorders.length) ? (
          <div className="rounded-2xl bg-surface-2/50 p-4">
            <NewRecorder
              onCreated={(r) => {
                setCreated(r)
                loadRecorders()
              }}
            />
            {recorders && recorders.length > 0 && (
              <Button size="sm" variant="ghost" block className="mt-2" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            )}
          </div>
        ) : (
          <Button block variant="secondary" onClick={() => setAdding(true)} disabled={!recorders}>
            + New recorder
          </Button>
        )}
        {!recorders ? (
          <p className="mt-4 text-[14px] text-muted">Loading…</p>
        ) : (
          (active.length > 0 || revoked.length > 0) && (
            <ul className="mt-3 -mb-3 divide-y divide-line" aria-label="Recorders">
              {[...active, ...revoked].map((r) => (
                <RecorderRow key={r.id} r={r} onChanged={changed} />
              ))}
            </ul>
          )
        )}
      </Panel>

      <Panel title="Real voice coverage">
        <Coverage items={byVoice} okByVoice={kept} loading={counting} />
      </Panel>

      {/* Afresh once a voice was taken out: its clips are gone. */}
      <Clips key={recorders?.filter((r) => r.takenOutAt).length ?? 0} recorders={recorders ?? []} items={byKey} onChanged={changed} />
    </>
  )
}
