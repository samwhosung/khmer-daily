// Record mode: small shared pieces (bilingual text, the record button, the sheet, mic help).
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, Cloud, CloudOff, Copy, LoaderCircle, Mic, RefreshCw, Square, X } from 'lucide-react'
import type { RecorderError } from '../../lib/recorder'
import { cn } from '../../lib/cn'
import { copyText } from '../../lib/share'
import { useModal } from '../ui/useModal'
import { isIOS, type RecordEngine, type TakePlayer } from './engine'
import { S, type Bi } from './strings'
import type { UploadQueue } from './uploads'

export const useEngine = (e: RecordEngine) => useSyncExternalStore(e.subscribe, () => e.snapshot)
export const usePlayer = (p: TakePlayer) => useSyncExternalStore(p.subscribe, () => p.playing)
export const useUploads = (q: UploadQueue) => useSyncExternalStore(q.subscribe, () => q.snapshot)

/** Khmer, then the English under it, smaller. */
export function BiText({ v, className, km, en, inline }: { v: Bi; className?: string; km?: string; en?: string; inline?: boolean }) {
  if (inline)
    return (
      <span className={className}>
        <span lang="km">{v.km}</span>
        {v.en && <span lang="en" className={cn('ml-1.5', en ?? 'text-[0.82em]')}>{v.en}</span>}
      </span>
    )
  return (
    <span className={cn('flex flex-col', className)}>
      <span lang="km" className={km}>
        {v.km}
      </span>
      {v.en && (
        <span lang="en" className={cn('leading-snug', en ?? 'text-[0.78em]')}>
          {v.en}
        </span>
      )}
    </span>
  )
}

/** "Khmer · English" for aria-label and title. */
export const biLabel = (v: Bi) => `${v.km} · ${v.en}`

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'good'
const variants: Record<BtnVariant, string> = {
  primary: 'bg-accent text-accent-fg active:brightness-95',
  good: 'bg-good text-bg active:brightness-95',
  secondary: 'bg-surface-2 text-fg active:bg-line',
  ghost: 'bg-transparent text-muted active:bg-surface-2',
}

/** A pill button with a two-line bilingual label. At least 56 px tall. */
export function BiButton({
  v,
  icon,
  variant = 'secondary',
  className,
  ...rest
}: { v: Bi; icon?: ReactNode; variant?: BtnVariant } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'>) {
  return (
    <button
      type="button"
      {...rest}
      className={cn(
        'inline-flex min-h-14 items-center justify-center gap-2.5 rounded-full px-5 py-1.5 font-semibold select-none',
        'transition-[filter,background-color,transform] duration-150 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none',
        variants[variant],
        className,
      )}
    >
      {icon}
      <BiText v={v} className={cn('min-w-0 leading-tight', icon ? 'items-start text-left' : 'items-center text-center')} km="whitespace-nowrap text-[16px]" en="whitespace-nowrap text-[12px] font-medium" />
    </button>
  )
}

/** Small round icon button with a bilingual accessible name. 48 px. */
export function RoundIcon({ v, children, className, ...rest }: { v: Bi; children: ReactNode } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'>) {
  return (
    <button
      type="button"
      aria-label={biLabel(v)}
      title={biLabel(v)}
      {...rest}
      className={cn(
        'inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-surface-2 text-fg transition-colors active:bg-line',
        'disabled:opacity-35 disabled:pointer-events-none',
        className,
      )}
    >
      {children}
    </button>
  )
}

/** Seconds since `from` (performance.now()), ticking. */
export function Elapsed({ from, className }: { from: number; className?: string }) {
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    const t = setInterval(() => setNow(performance.now()), 100)
    return () => clearInterval(t)
  }, [])
  return <span className={cn('tabular-nums', className)}>{Math.max(0, (now - from) / 1000).toFixed(1)}s</span>
}

/**
 * The big round record button. Idle: a mic; recording: a stop square, with a ring that swells
 * with the voice (drawn straight from the engine's meter, not through React).
 */
export function RecordButton({
  engine,
  onRecord,
  size = 'lg',
  label,
  disabled,
}: {
  engine: RecordEngine
  onRecord: () => void
  size?: 'lg' | 'md'
  label?: Bi
  disabled?: boolean
}) {
  const snap = useEngine(engine)
  const ring = useRef<HTMLSpanElement>(null)
  const recording = snap.state === 'recording'
  const asking = snap.state === 'asking'
  useEffect(
    () =>
      engine.onLevel((level) => {
        const el = ring.current
        if (!el) return
        el.style.transform = `scale(${1 + level * 0.55})`
        el.style.opacity = String(level > 0 ? 0.25 + level * 0.6 : 0)
      }),
    [engine],
  )
  const box = size === 'lg' ? 'size-24' : 'size-20'
  const name = recording ? S.stopLabel : (label ?? S.recordLabel)
  return (
    <span className={cn('relative inline-flex items-center justify-center', box)}>
      <span ref={ring} aria-hidden className="absolute inset-0 rounded-full bg-again opacity-0 transition-[transform,opacity] duration-75" />
      <button
        type="button"
        onClick={() => (recording || asking ? engine.stop() : onRecord())}
        disabled={disabled}
        aria-label={biLabel(name)}
        aria-pressed={recording}
        className={cn(
          'relative inline-flex items-center justify-center rounded-full shadow-sheet transition-[background-color,transform] duration-150 active:scale-95',
          'disabled:opacity-40 disabled:pointer-events-none',
          box,
          recording ? 'bg-again text-white' : 'bg-accent text-accent-fg',
        )}
      >
        {asking ? (
          <LoaderCircle size={34} className="animate-spin" />
        ) : recording ? (
          <Square size={30} fill="currentColor" strokeWidth={0} />
        ) : (
          <Mic size={size === 'lg' ? 40 : 34} strokeWidth={2.2} />
        )}
      </button>
    </span>
  )
}

/** A bottom sheet with a bilingual title. */
export function RecSheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: Bi; children: ReactNode; footer?: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  useModal(panel, open, onClose)
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal aria-label={biLabel(title)}>
      <div className="absolute inset-0 bg-overlay animate-fade" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        className="relative flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-[22px] bg-surface pb-safe shadow-sheet outline-none animate-sheet sm:rounded-[22px]"
      >
        <div className="flex shrink-0 items-center gap-2 px-5 pt-4">
          <BiText v={title} className="min-w-0 flex-1 font-semibold" km="text-[18px]" en="text-[13px] font-medium" />
          <button type="button" onClick={onClose} aria-label={biLabel(S.close)} className="inline-flex size-12 items-center justify-center rounded-full text-muted active:bg-surface-2">
            <X size={22} />
          </button>
        </div>
        <div className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-2', footer ? 'pb-2' : 'pb-6')}>{children}</div>
        {footer && <div className="shrink-0 px-5 pb-4 pt-2">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

/** Upload state, top right: all saved / n sending / offline. */
/** `quiet`: only when answers can't be sent, for who came for a minute. */
export function UploadBadge({ queue, quiet }: { queue: UploadQueue; quiet?: boolean }) {
  const s = useUploads(queue)
  if (quiet && !s.offline) return <span role="status" aria-live="polite" />
  const [label, icon, tone] =
    s.pending === 0
      ? [S.saved, <Check key="c" size={15} strokeWidth={2.6} />, 'text-good']
      : s.offline
        ? [S.offline, <CloudOff key="o" size={15} />, 'text-hard']
        : [S.uploading(s.pending), <Cloud key="u" size={15} className="animate-pulse" />, 'text-muted']
  return (
    <span role="status" aria-live="polite" aria-label={biLabel(label)} className={cn('inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-surface-2 px-2.5 py-1 text-[12px] font-medium', tone)}>
      {icon}
      <BiText v={label} className="leading-tight" km="text-[12px]" en="text-[12px]" />
    </span>
  )
}

const errorText: Record<RecorderError, Bi> = {
  denied: S.micBlocked,
  'no-mic': S.micNone,
  busy: S.micBusy,
  unsupported: S.micUnsupported,
  failed: S.micFailed,
}

/** What went wrong with the mic, and how to fix it on this phone. */
export function MicHelp({ error, onRetry }: { error: RecorderError; onRetry: () => void }) {
  const [copied, setCopied] = useState(false)
  const ios = isIOS()
  const steps = ios ? [S.micBlockedIphone, S.micBlockedAndroid] : [S.micBlockedAndroid, S.micBlockedIphone]
  const copy = async () => {
    if (await copyText(location.href)) setCopied(true)
  }
  return (
    <div role="alert" className="rounded-[var(--radius-card)] bg-again-soft p-4 text-fg">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-again text-white">
          <Mic size={18} />
        </span>
        <BiText v={errorText[error]} className="font-semibold" km="text-[17px]" en="text-[13px] font-medium" />
      </div>
      {(error === 'denied' || error === 'unsupported') && (
        <ol className="mt-3 space-y-3 text-[14px]">
          {(error === 'denied' ? steps : []).map((s) => (
            <li key={s.en}>
              <BiText v={s} km="leading-relaxed" en="text-[12.5px]" />
            </li>
          ))}
          <li>
            <BiText v={S.micInApp} km="leading-relaxed" en="text-[12.5px]" />
          </li>
        </ol>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <BiButton v={error === 'denied' ? S.reload : S.retry} variant="primary" icon={<RefreshCw size={18} />} onClick={error === 'denied' ? () => location.reload() : onRetry} />
        {(error === 'denied' || error === 'unsupported') && (
          <BiButton v={copied ? S.copied : S.copyLink} icon={copied ? <Check size={18} /> : <Copy size={18} />} onClick={() => void copy()} />
        )}
      </div>
    </div>
  )
}
