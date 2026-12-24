// Record mode: the recording session. One text at a time: read it, tap, say it, it stops by
// itself, hear it back, Keep (or Again). Kept takes upload in the background (uploads.ts).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, ChevronDown, ChevronLeft, CircleHelp, Coffee, LinkIcon, List, PartyPopper, Play, RotateCcw, SkipForward, Star } from 'lucide-react'
import { RECORD_LIMITS, type RecordVoice, type SkipReason } from '@shared/api'
import { cn } from '../../lib/cn'
import { clipUrl } from '../../lib/recordApi'
import {
  batchProgress,
  isDone,
  itemsOf,
  nextTodo,
  RECORD_BATCHES,
  resumePoint,
  type RecordBatch,
  type RecordItem,
  type StatusMap,
} from '../../lib/recordQueue'
import { C } from './checkStrings'
import type { RecordEngine, Take, TakePlayer } from './engine'
import { Tips } from './Landing'
import { CONSENT_VERSION, S, warningText, type Bi } from './strings'
import { BLOCKING_WARNINGS } from './vad'
import type { UploadQueue } from './uploads'
import { BiButton, BiText, biLabel, Elapsed, MicHelp, RecordButton, RecSheet, RoundIcon, UploadBadge, useEngine, usePlayer, useUploads } from './ui'

type View = 'item' | 'done' | 'break' | 'all' | 'milestone'
type SheetKind = null | 'skip' | 'list' | 'batches' | 'help'

/** The server would refuse it (RECORD_LIMITS): record it again. */
const fitsLimits = (t: Take) => t.ms >= RECORD_LIMITS.minMs + 50 && t.ms <= RECORD_LIMITS.maxMs && t.blob.size >= RECORD_LIMITS.minBytes && t.blob.size <= RECORD_LIMITS.maxBytes
/** Nothing heard, or cut off by the time limit: a silent or truncated clip must never replace the computer voice. */
const blocking = (t: Take) => t.warnings.find((w) => BLOCKING_WARNINGS.includes(w))
const keepable = (t: Take) => fitsLimits(t) && !blocking(t)

/** A short celebration every this many kept takes in one visit. */
const MILESTONE_EVERY = 50
const MILESTONE_BIG = 150

/** Bigger script for short texts: a single word fills the card, a long phrase still fits. */
function scriptSize(km: string): string {
  const n = [...km].length
  if (n <= 6) return 'text-[54px] short:text-[46px]'
  if (n <= 14) return 'text-[44px] short:text-[38px]'
  if (n <= 26) return 'text-[34px] short:text-[30px]'
  if (n <= 44) return 'text-[28px] short:text-[25px]'
  return 'text-[23px]'
}

export function Session({
  token,
  voice,
  items,
  initial,
  engine,
  player,
  queue,
}: {
  token: string
  voice: RecordVoice
  items: RecordItem[]
  initial: StatusMap
  engine: RecordEngine
  player: TakePlayer
  queue: UploadQueue
}) {
  const [statuses, setStatuses] = useState<StatusMap>(initial)
  const statusesRef = useRef(statuses)
  statusesRef.current = statuses
  const [start] = useState(() => resumePoint(items, initial))
  const [batch, setBatch] = useState<RecordBatch>(start?.batch ?? 'sounds')
  const [idx, setIdx] = useState(start?.index ?? 0)
  const [view, setView] = useState<View>(start ? 'item' : 'all')
  const [dir, setDir] = useState<'next' | 'prev'>('next')
  const [take, setTakeState] = useState<Take | null>(null)
  const takeRef = useRef<Take | null>(null)
  const [sheet, setSheet] = useState<SheetKind>(null)
  const [toast, setToast] = useState<Bi | null>(null)
  /** This visit's kept takes by key (blob URLs), to play back without a download. */
  const kept = useRef(new Map<string, string>())
  /** Takes kept this visit (for the milestones). */
  const visitKept = useRef(0)
  const [milestone, setMilestone] = useState(0)
  const snap = useEngine(engine)
  const up = useUploads(queue)
  const playing = usePlayer(player)

  const list = useMemo(() => itemsOf(items, batch), [items, batch])
  const item: RecordItem | undefined = list[Math.min(idx, list.length - 1)]
  const progress = useMemo(() => batchProgress(items, statuses), [items, statuses])
  const totalDone = RECORD_BATCHES.reduce((n, b) => n + progress[b].done, 0)
  const currentKey = useRef<string | undefined>(item?.key)
  currentKey.current = view === 'item' ? item?.key : undefined

  const setTake = useCallback((t: Take | null) => {
    const old = takeRef.current
    if (old && old !== t && ![...kept.current.values()].includes(old.url)) URL.revokeObjectURL(old.url)
    takeRef.current = t
    setTakeState(t)
  }, [])

  // ------------------------------------------------------------ lifecycle

  // Uploads that fail for good (the server will never take them): back on the to-do list.
  useEffect(
    () =>
      queue.onSettled((s) => {
        if (s.ok || s.kind === 'check') return
        setStatuses((m) => ({ ...m, [s.key]: { status: 'error' } }))
        setToast(S.dropped)
      }),
    [queue],
  )

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(t)
  }, [toast])

  // Keep the screen on while the session is open; let go of the mic in the background.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let alive = true
    const request = async () => {
      try {
        if (alive && document.visibilityState === 'visible' && 'wakeLock' in navigator) lock = await navigator.wakeLock.request('screen')
      } catch {
        // battery saver, or not allowed: the screen may dim, nothing else
      }
    }
    void request()
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void request()
      else {
        engine.release()
        player.stop()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', onVisibility)
      void lock?.release().catch(() => {})
    }
  }, [engine, player])

  // Leaving with takes still unsent: the browser asks first (they'd go next visit anyway).
  useEffect(() => {
    if (!up.pending) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [up.pending])

  useEffect(
    () => () => {
      for (const url of kept.current.values()) URL.revokeObjectURL(url)
      if (takeRef.current) URL.revokeObjectURL(takeRef.current.url)
    },
    [],
  )

  // ------------------------------------------------------------ actions

  const leaveItem = () => {
    if (engine.snapshot.state === 'recording' || engine.snapshot.state === 'asking') engine.cancel()
    player.stop()
    setTake(null)
  }

  const go = (i: number, d: 'next' | 'prev', b: RecordBatch = batch) => {
    leaveItem()
    setDir(d)
    setBatch(b)
    setIdx(i)
    setView('item')
    setSheet(null)
  }

  const advance = (map: StatusMap, celebrate = false) => {
    const n = nextTodo(list, map, idx)
    if (n == null) {
      leaveItem()
      setView('done')
    } else {
      go(n, 'next')
      // Every 50 this visit: a moment to rest, or to see how far they've come (the next item waits).
      if (celebrate) {
        setMilestone(visitKept.current)
        setView('milestone')
      }
    }
  }

  const record = async () => {
    if (!item) return
    const key = item.key
    player.prime()
    player.stop()
    setTake(null)
    const t = await engine.start({ chars: [...item.km].length })
    if (!t) return
    if (currentKey.current !== key) return URL.revokeObjectURL(t.url) // moved on mid-take
    setTake(t)
    void player.play(t.url)
  }

  const keep = () => {
    const t = takeRef.current
    if (!t || !item || !keepable(t)) return
    void queue.addClip({ key: item.key, km: item.km, blob: t.blob, mime: t.mime, ms: t.ms, consent: CONSENT_VERSION })
    const old = kept.current.get(item.key)
    if (old && old !== t.url) URL.revokeObjectURL(old)
    kept.current.set(item.key, t.url)
    takeRef.current = null
    setTakeState(null)
    const map: StatusMap = { ...statusesRef.current, [item.key]: { status: 'ok' } }
    setStatuses(map)
    visitKept.current++
    advance(map, visitKept.current % MILESTONE_EVERY === 0)
  }

  const skip = (reason: SkipReason, note: string) => {
    if (!item) return
    // A take still waiting to upload is never replaced by a skip (Skip isn't offered then anyway).
    if (!queue.addSkip({ key: item.key, km: item.km, reason, note: note.trim() || undefined, meaning: item.meaning })) return setSheet(null)
    const map: StatusMap = { ...statusesRef.current, [item.key]: { status: 'skipped', reason } }
    setStatuses(map)
    setSheet(null)
    advance(map)
  }

  const chooseBatch = (b: RecordBatch) => {
    const r = resumePoint(items, statusesRef.current, b)
    go(r?.index ?? 0, 'next', b)
  }

  /** The take on file for a text: this visit's, one still waiting to upload, or the server's. */
  const savedUrl = (key: string): string => {
    const mine = kept.current.get(key)
    if (mine) return mine
    const local = queue.localClip(key)
    if (local) {
      const url = URL.createObjectURL(new Blob([local.data], { type: local.mime }))
      kept.current.set(key, url)
      return url
    }
    return clipUrl(token, key)
  }

  // ------------------------------------------------------------ keyboard (desktop, a Bluetooth keyboard)

  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  keys.current = (e) => {
    if (sheet || view !== 'item' || e.metaKey || e.ctrlKey || e.altKey) return
    const tag = (e.target as HTMLElement | null)?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return
    const rec = snap.state === 'recording' || snap.state === 'asking'
    if (e.key === ' ') {
      e.preventDefault()
      if (rec) engine.stop()
      else void record()
    } else if (e.key === 'Enter' && take) {
      e.preventDefault()
      keep()
    } else if (e.key === 'ArrowLeft' && idx > 0 && !rec) go(idx - 1, 'prev')
  }
  useEffect(() => {
    const h = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  // ------------------------------------------------------------ render

  const bp = progress[batch]
  const header = (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/95 pt-safe backdrop-blur">
      <div className="mx-auto flex max-w-md items-center gap-2 px-3 pt-2">
        <button
          type="button"
          onClick={() => setSheet('batches')}
          aria-label={`${biLabel(S.parts)}: ${biLabel(S.batch[batch])}`}
          className="flex min-h-12 min-w-0 items-center gap-1 rounded-xl px-2 text-left active:bg-surface-2"
        >
          <BiText v={S.batch[batch]} className="min-w-0 font-semibold leading-tight" km="truncate text-[17px]" en="truncate text-[11.5px] font-medium" />
          <ChevronDown size={18} className="shrink-0 text-muted" />
        </button>
        <span className="flex-1" />
        <UploadBadge queue={queue} />
        <button
          type="button"
          onClick={() => setSheet('help')}
          aria-label={biLabel(S.help)}
          className="inline-flex size-12 shrink-0 items-center justify-center rounded-full text-muted active:bg-surface-2"
        >
          <CircleHelp size={22} />
        </button>
      </div>
      <div className="mx-auto max-w-md px-5 pb-2.5">
        <div
          className="h-2 overflow-hidden rounded-full bg-surface-2"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={bp.total}
          aria-valuenow={bp.done}
          aria-label={biLabel(S.batch[batch])}
        >
          <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${bp.total ? (100 * bp.done) / bp.total : 0}%` }} />
        </div>
        <div className="mt-1 flex justify-between text-[12px] tabular-nums text-muted">
          <span className="font-semibold text-fg">
            {bp.done} / {bp.total}
          </span>
          <BiText v={S.total(totalDone, items.length)} inline className="text-[12px]" en="text-[11px]" />
        </div>
      </div>
      {up.revoked && (
        <div role="alert" className="bg-again-soft px-4 py-2 text-[13px] text-again">
          <BiText v={S.revoked} en="text-[11.5px]" />
        </div>
      )}
    </header>
  )

  const sheets = (
    <>
      <RecSheet open={sheet === 'help'} onClose={() => setSheet(null)} title={S.help}>
        <Tips />
      </RecSheet>
      <BatchSheet open={sheet === 'batches'} onClose={() => setSheet(null)} current={batch} progress={progress} onPick={chooseBatch} />
      <ListSheet
        open={sheet === 'list'}
        onClose={() => setSheet(null)}
        batch={batch}
        list={list}
        statuses={statuses}
        current={idx}
        onPick={(i) => go(i, i < idx ? 'prev' : 'next')}
      />
      {item && <SkipSheet key={item.key} open={sheet === 'skip'} onClose={() => setSheet(null)} voice={voice} onSkip={skip} />}
      {toast && (
        <div role="status" className="fixed inset-x-4 bottom-6 z-40 mx-auto max-w-md rounded-2xl bg-fg px-4 py-3 text-[14px] text-bg shadow-sheet animate-rise">
          <BiText v={toast} en="text-[12px]" />
        </div>
      )}
    </>
  )

  // The link was turned off mid-session: nothing more can be sent, so nothing more is recorded.
  if (up.revoked)
    return (
      <main className="flex min-h-full flex-col items-center justify-center px-6 text-center">
        <LinkIcon size={36} className="text-muted" />
        <BiText v={S.badLink} className="mt-4 items-center font-bold" km="text-[22px]" en="text-[14px] text-muted" />
        <BiText v={S.badLinkHelp} className="mt-2 items-center text-muted" km="text-[15px]" en="text-[13px]" />
      </main>
    )

  if (view !== 'item' || !item) {
    const nextBatch = RECORD_BATCHES.find((b) => b !== batch && progress[b].done < progress[b].total)
    return (
      <div className="flex min-h-full flex-col">
        {header}
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-5 py-8 text-center animate-rise">
          {view === 'milestone' ? (
            <>
              <span className="inline-flex size-20 items-center justify-center rounded-full bg-accent-soft text-accent">
                <Star size={38} fill="currentColor" />
              </span>
              <BiText v={S.milestone(milestone)} className="mt-5 items-center font-bold" km="text-[24px] leading-snug" en="text-[15px] text-muted" />
              <BiText v={milestone >= MILESTONE_BIG ? S.milestoneBig : S.milestoneBody} className="mt-3 items-center text-muted" km="text-[15px]" en="text-[13px]" />
              <BiButton v={S.keepGoing} variant="primary" className="mt-8 w-full" icon={<ArrowRight size={20} />} onClick={() => setView('item')} />
              <BiButton v={S.takeBreak} className="mt-3 w-full" icon={<Coffee size={20} />} onClick={() => setView('break')} />
            </>
          ) : view === 'break' ? (
            <>
              <span className="inline-flex size-20 items-center justify-center rounded-full bg-surface-2 text-accent">
                <Coffee size={36} />
              </span>
              <BiText v={S.breakTitle} className="mt-5 items-center font-bold" km="text-[24px]" en="text-[15px] text-muted" />
              <BiText v={up.pending ? S.breakWait : S.breakBody} className="mt-3 items-center text-muted" km="text-[15px]" en="text-[13px]" />
              <BiButton v={S.keepGoing} variant="primary" className="mt-8 w-full" icon={<ArrowRight size={20} />} onClick={() => chooseBatch(nextBatchOr(batch, progress))} />
            </>
          ) : view === 'all' || !nextBatch ? (
            <>
              <span className="inline-flex size-20 items-center justify-center rounded-full bg-good-soft text-good">
                <PartyPopper size={38} />
              </span>
              <BiText v={S.allDone} className="mt-5 items-center font-bold" km="text-[24px] leading-snug" en="text-[15px] text-muted" />
              <BiText v={S.allDoneBody} className="mt-3 items-center text-muted" km="text-[15px]" en="text-[13px]" />
              {up.pending > 0 && <BiText v={S.breakWait} className="mt-3 items-center text-hard" km="text-[14px]" en="text-[12px]" />}
              <BiButton v={S.parts} className="mt-8 w-full" onClick={() => setSheet('batches')} icon={<List size={20} />} />
            </>
          ) : (
            <>
              <span className="inline-flex size-20 items-center justify-center rounded-full bg-good-soft text-good">
                <PartyPopper size={38} />
              </span>
              <BiText v={S.greatWork} className="mt-5 items-center font-bold" km="text-[28px]" en="text-[15px] text-muted" />
              <BiText v={S.batchDone(S.batch[batch])} className="mt-2 items-center" km="text-[17px]" en="text-[13px] text-muted" />
              <p className="mt-4 rounded-full bg-surface-2 px-4 py-2 text-[14px] tabular-nums">
                <BiText v={S.counts(bp.ok, bp.skipped)} inline en="text-[12px]" />
              </p>
              <BiButton v={S.nextBatch(S.batch[nextBatch])} variant="primary" className="mt-8 w-full" icon={<ArrowRight size={20} />} onClick={() => chooseBatch(nextBatch)} />
              <BiButton v={S.takeBreak} className="mt-3 w-full" icon={<Coffee size={20} />} onClick={() => setView('break')} />
            </>
          )}
        </main>
        {sheets}
      </div>
    )
  }

  const status = statuses[item.key]?.status
  const pending = queue.isPending(item.key)
  const rec = snap.state === 'recording' || snap.state === 'asking'
  const phase: 'ready' | 'rec' | 'review' | 'done' = rec ? 'rec' : take ? 'review' : isDone(statuses, item.key) ? 'done' : 'ready'
  
  return (
    // Clipped at the sides: the next text slides in from there, and the page would be wider than the phone from then on.
    <div className="flex h-full flex-col overflow-x-clip">
      {header}
      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col">
        {/* The text to read */}
        <section
          key={`${batch}:${item.key}`}
          aria-live="polite"
          className={cn(
            'flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-5 py-4 text-center',
            dir === 'next' ? 'animate-slide-next' : 'animate-slide-prev',
          )}
        >
          {item.cue && (
            <p lang="en" className="mb-3 line-clamp-2 max-w-[22rem] text-[13px] leading-snug text-muted">
              {item.cue}
            </p>
          )}
          {/* The question this answers comes first: it's what the line replies to. */}
          {item.answers && (
            <div className="mb-4 flex max-w-full flex-col items-center gap-0.5 rounded-2xl bg-surface-2 px-4 py-2">
              <BiText v={S.answers} inline className="text-[12px] text-muted" en="text-[11px]" />
              <span lang="km" className="text-[19px] leading-snug text-fg">
                {item.answers}
              </span>
            </div>
          )}
          {item.batch === 'sounds' && <BiText v={S.sayNormally} inline className="mb-3 text-[12.5px] text-muted" en="text-[11px]" />}
          <p lang="km" className={cn('max-w-full break-words font-medium text-fg', scriptSize(item.km))} style={{ lineHeight: 1.45 }}>
            {item.km}
          </p>
          {item.question && (
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-easy-soft px-3 py-1 text-[13px] font-semibold text-easy">
              <span aria-hidden>?</span>
              <BiText v={S.questionHint} inline en="text-[11.5px] font-medium" />
            </span>
          )}
          {item.meaning && (
            <p lang="en" className="mt-3 max-w-[22rem] text-[15px] leading-snug text-muted">
              {item.meaning}
            </p>
          )}
          {/* A minimal-pair partner sits below, quietly: the word to read stays the first thing seen. */}
          {!item.answers && item.pairWith && (
            <p className="mt-5 inline-flex max-w-full items-baseline gap-2 rounded-full bg-surface-2 px-3 py-1">
              <BiText v={S.pairWith} inline className="text-[12px] text-muted" en="text-[11px]" />
              <span lang="km" className="text-[16px] text-fg">
                {item.pairWith}
              </span>
            </p>
          )}
          {(status === 'rejected' || status === 'error') && !take && (
            <span className="mt-4 rounded-full bg-again-soft px-3 py-1 text-[13px] text-again">
              <BiText v={status === 'error' ? S.errorState : S.stRejected} inline en="text-[11.5px]" />
            </span>
          )}
        </section>

        {/* Controls, in the thumb zone */}
        <div className="shrink-0 px-4 pb-safe">
          <div className="pb-4">
            {snap.state === 'error' && snap.error ? (
              <div className="max-h-[50dvh] overflow-y-auto">
                <MicHelp
                  error={snap.error}
                  onRetry={() => {
                    engine.clearError()
                    void record()
                  }}
                />
              </div>
            ) : phase === 'review' && take ? (
              <ReviewControls take={take} playing={!!playing} onPlay={() => void player.play(take.url)} onAgain={() => void record()} onKeep={keep} />
            ) : (
              <>
                {phase === 'done' && (
                  <div className="mb-3 flex items-center justify-center gap-2">
                    <span
                      className={cn(
                        'inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold',
                        status === 'skipped' ? 'bg-surface-2 text-muted' : 'bg-good-soft text-good',
                      )}
                    >
                      {status === 'skipped' ? <SkipForward size={15} /> : <Check size={15} strokeWidth={2.6} />}
                      <BiText v={pending ? S.pendingState : status === 'skipped' ? S.skippedState : S.recorded} inline en="text-[11.5px] font-medium" />
                    </span>
                    {status === 'ok' && (
                      <button
                        type="button"
                        onClick={() => void player.play(savedUrl(item.key))}
                        aria-label={biLabel(S.playBack)}
                        className={cn('inline-flex size-12 items-center justify-center rounded-full bg-surface-2 text-fg active:bg-line', playing && 'animate-pulse-ring')}
                      >
                        <Play size={20} fill="currentColor" className="translate-x-[6%]" />
                      </button>
                    )}
                  </div>
                )}
                <div className="flex items-center justify-between px-1">
                  <RoundIcon v={S.back} onClick={() => go(idx - 1, 'prev')} disabled={idx === 0 || rec}>
                    <ChevronLeft size={24} />
                  </RoundIcon>
                  <RecordButton engine={engine} onRecord={() => void record()} label={phase === 'done' ? S.rerecord : undefined} />
                  <RoundIcon v={S.list} onClick={() => setSheet('list')} disabled={rec}>
                    <List size={22} />
                  </RoundIcon>
                </div>
                <div className="mt-2 flex min-h-11 items-center justify-center text-center text-[14px]" aria-live="polite">
                  {snap.state === 'recording' ? (
                    <span className="flex items-center gap-2 font-semibold text-again">
                      <span className="size-2.5 animate-pulse rounded-full bg-again" aria-hidden />
                      <BiText v={S.listening} className="items-start" en="text-[11.5px] font-medium" />
                      {snap.startedAt != null && <Elapsed from={snap.startedAt} className="text-[12px] font-medium text-muted" />}
                    </span>
                  ) : snap.state === 'asking' ? (
                    <BiText v={S.asking} className="items-center text-muted" en="text-[11.5px]" />
                  ) : phase === 'done' ? (
                    <button
                      type="button"
                      onClick={() => advance(statusesRef.current)}
                      className="inline-flex min-h-12 items-center gap-1.5 rounded-full px-4 font-semibold text-accent active:bg-surface-2"
                    >
                      <BiText v={S.continue} inline en="text-[11.5px] font-medium" />
                      <ArrowRight size={18} />
                    </button>
                  ) : (
                    <BiText v={S.tapToRecord} className="items-center text-muted" en="text-[11.5px]" />
                  )}
                </div>
                {/* Skip only what has no take yet: replacing a take is Record again, never a mis-tap away. */}
                {!rec && status !== 'skipped' && status !== 'ok' && !pending && (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={() => setSheet('skip')}
                      className="inline-flex min-h-12 items-center gap-1.5 rounded-full px-4 text-[13px] text-muted active:bg-surface-2"
                    >
                      <SkipForward size={15} />
                      <BiText v={S.skip} inline en="text-[11.5px]" />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </main>
      {sheets}
    </div>
  )
}

function nextBatchOr(current: RecordBatch, progress: ReturnType<typeof batchProgress>): RecordBatch {
  if (progress[current].done < progress[current].total) return current
  return RECORD_BATCHES.find((b) => progress[b].done < progress[b].total) ?? current
}

function ReviewControls({ take, playing, onPlay, onAgain, onKeep }: { take: Take; playing: boolean; onPlay: () => void; onAgain: () => void; onKeep: () => void }) {
  const ok = keepable(take)
  const block = blocking(take)
  const warnings = ok ? take.warnings : []
  return (
    <div className="animate-rise">
      {!ok && (
        <div role="alert" className="mb-3 rounded-xl bg-again-soft px-3 py-2 text-[14px] text-again">
          <BiText v={block ? warningText(block) : S.tooShort} en="text-[12px]" />
        </div>
      )}
      {warnings.map((w) => (
        <div key={w} role="alert" className="mb-3 rounded-xl bg-hard-soft px-3 py-2 text-[14px] text-fg">
          <BiText v={warningText(w)} en="text-[12px]" />
        </div>
      ))}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onPlay}
          aria-label={biLabel(S.playBack)}
          className={cn('inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-surface-2 text-fg active:bg-line', playing && 'bg-accent-soft text-accent')}
        >
          <Play size={22} fill="currentColor" className="translate-x-[6%]" />
        </button>
        <BiButton v={S.again} icon={<RotateCcw size={19} />} onClick={onAgain} className={cn('px-4', ok ? 'flex-1' : 'flex-[2]')} variant={ok ? 'secondary' : 'primary'} />
        {ok && (
          <BiButton
            v={S.keep}
            variant={warnings.length ? 'secondary' : 'primary'}
            icon={<Check size={22} strokeWidth={2.6} />}
            onClick={onKeep}
            autoFocus
            className="flex-[1.35] px-4"
          />
        )}
      </div>
    </div>
  )
}

function BatchSheet({
  open,
  onClose,
  current,
  progress,
  onPick,
}: {
  open: boolean
  onClose: () => void
  current: RecordBatch
  progress: ReturnType<typeof batchProgress>
  onPick: (b: RecordBatch) => void
}) {
  return (
    <RecSheet open={open} onClose={onClose} title={S.parts}>
      <ul className="space-y-2">
        {RECORD_BATCHES.filter((b) => progress[b].total > 0).map((b, i) => {
          const p = progress[b]
          const done = p.done >= p.total
          return (
            <li key={b}>
              <button
                type="button"
                onClick={() => onPick(b)}
                aria-current={b === current}
                className={cn(
                  'flex w-full items-center gap-3 rounded-[var(--radius-card)] p-3 text-left active:bg-surface-2',
                  b === current ? 'bg-accent-soft' : 'bg-surface-2/60',
                )}
              >
                <span
                  className={cn(
                    'inline-flex size-9 shrink-0 items-center justify-center rounded-full text-[15px] font-bold',
                    done ? 'bg-good text-white' : 'bg-surface text-fg',
                  )}
                >
                  {done ? <Check size={18} strokeWidth={2.8} /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <BiText v={S.batch[b]} className="font-semibold" km="text-[16px] leading-snug" en="text-[12px] font-medium" />
                  <BiText v={S.batchHint[b]} className="mt-0.5 text-muted" km="text-[12.5px] leading-snug" en="text-[11px]" />
                  <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-line">
                    <span className="block h-full rounded-full bg-accent" style={{ width: `${(100 * p.done) / p.total}%` }} />
                  </span>
                </span>
                <span className="shrink-0 text-[13px] tabular-nums text-muted">
                  {p.done}/{p.total}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </RecSheet>
  )
}

function ListSheet({
  open,
  onClose,
  batch,
  list,
  statuses,
  current,
  onPick,
}: {
  open: boolean
  onClose: () => void
  batch: RecordBatch
  list: RecordItem[]
  statuses: StatusMap
  current: number
  onPick: (i: number) => void
}) {
  const here = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (open) here.current?.scrollIntoView({ block: 'center' })
  }, [open])
  return (
    <RecSheet open={open} onClose={onClose} title={S.batch[batch]}>
      <div className="mb-2 flex gap-3 text-[11.5px] text-muted">
        <Legend dot="bg-good" v={S.stDone} />
        <Legend dot="bg-faint" v={S.stSkipped} />
        <Legend dot="border-2 border-line bg-transparent" v={S.stTodo} />
      </div>
      <ol>
        {list.map((it, i) => {
          const s = statuses[it.key]?.status
          return (
            <li key={it.key} ref={i === current ? here : undefined}>
              <button
                type="button"
                onClick={() => onPick(i)}
                aria-current={i === current}
                className={cn('flex min-h-12 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left active:bg-surface-2', i === current && 'bg-accent-soft')}
              >
                <span className="w-7 shrink-0 text-right text-[11px] tabular-nums text-faint">{i + 1}</span>
                <span
                  aria-label={biLabel(s === 'ok' ? S.stDone : s === 'skipped' ? S.stSkipped : s === 'rejected' || s === 'error' ? S.stRejected : S.stTodo)}
                  className={cn(
                    'inline-flex size-5 shrink-0 items-center justify-center rounded-full',
                    s === 'ok' ? 'bg-good text-white' : s === 'skipped' ? 'bg-faint text-white' : s === 'rejected' || s === 'error' ? 'bg-again text-white' : 'border-2 border-line',
                  )}
                >
                  {s === 'ok' && <Check size={12} strokeWidth={3} />}
                  {s === 'skipped' && <SkipForward size={10} />}
                  {(s === 'rejected' || s === 'error') && <RotateCcw size={10} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span lang="km" className="block truncate text-[16px] leading-snug">
                    {it.km}
                  </span>
                  <span lang="en" className="block truncate text-[12px] text-muted">
                    {it.meaning}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </RecSheet>
  )
}

function Legend({ dot, v }: { dot: string; v: Bi }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn('inline-block size-2.5 rounded-full', dot)} />
      <BiText v={v} inline en="text-[10.5px]" />
    </span>
  )
}

function SkipSheet({ open, onClose, voice, onSkip }: { open: boolean; onClose: () => void; voice: RecordVoice; onSkip: (r: SkipReason, note: string) => void }) {
  const [reason, setReason] = useState<SkipReason | null>(null)
  const [note, setNote] = useState('')
  const reasons: SkipReason[] = ['unnatural', 'wrong', 'other-gender', 'rather-not', 'other']
  return (
    <RecSheet
      open={open}
      onClose={onClose}
      title={S.skipTitle}
      footer={
        <BiButton
          v={S.skipConfirm}
          variant="primary"
          className="w-full"
          icon={<SkipForward size={19} />}
          disabled={!reason || (reason === 'other' && !note.trim())}
          onClick={() => reason && onSkip(reason, note)}
        />
      }
    >
      <div role="radiogroup" aria-label={biLabel(S.skipTitle)} className="space-y-2">
        {reasons.map((r) => {
          const v = r === 'other-gender' ? S.otherGender(voice) : S.reasons[r]
          const on = reason === r
          return (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setReason(r)}
              className={cn(
                'flex min-h-14 w-full items-center gap-3 rounded-[var(--radius-card)] border-2 px-3.5 py-2 text-left transition-colors',
                on ? 'border-accent bg-accent-soft' : 'border-transparent bg-surface-2',
              )}
            >
              <span className={cn('inline-flex size-5 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-accent' : 'border-faint')}>
                {on && <span className="size-2.5 rounded-full bg-accent" />}
              </span>
              <BiText v={v} km="text-[15.5px] leading-snug" en="text-[12px]" />
            </button>
          )
        })}
      </div>
      {reason && (
        <label className="mt-4 block">
          <BiText v={S.noteLabel} inline className="text-[13px] font-semibold" en="text-[11.5px] font-medium" />
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 300))}
            placeholder={`${S.notePlaceholder.km} · ${S.notePlaceholder.en}`}
            rows={3}
            lang="km"
            className="mt-1.5 block w-full resize-none rounded-xl border border-line bg-bg px-3 py-2 text-[16px] text-fg outline-none focus:border-accent"
          />
        </label>
      )}
      {/* The two that are corrections (routes/record.ts puts them on the list with those from "Check phrases"). */}
      {(reason === 'unnatural' || reason === 'wrong') && <BiText v={C.reuse} className="mt-2 text-muted" km="text-[13.5px] leading-relaxed" en="text-[12px]" />}
    </RecSheet>
  )
}
