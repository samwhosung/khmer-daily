import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Mic, Play, RotateCcw, Square, User, Volume2 } from 'lucide-react'
import { cn } from '../../lib/cn'
import { playAudio, playSequence, stopAudio, useAudio, useSequence } from '../../lib/audio'
import { useT } from '../../lib/i18n'
import { MAX_TAKE_MS, useRecorder } from '../../lib/recorder'

/**
 * "Say it": record yourself, then hear the model voice and your take back to back. Takes stay in
 * memory only (never stored or sent). `km` names the phrase: a new one drops the old take.
 * compact: one row with no header or hints (a word sheet, a guide's example).
 * bare: no header or box of its own, for a section that carries its own title.
 */
export function SayIt({ model, km, compact, bare }: { model: string; km: string; compact?: boolean; bare?: boolean }) {
  const S = useT('enapp').sayIt
  const rec = useRecorder()
  const seqKey = `sayit:${model}:${rec.url ?? ''}`
  const both = useSequence(rec.url ? [model, rec.url] : [model], seqKey)
  const modelAudio = useAudio(model)
  const you = useAudio(rec.url ?? '')

  // Seconds counter while recording.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (rec.state !== 'recording') return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [rec.state])
  const seconds = rec.startedAt ? Math.min(Math.floor((now - rec.startedAt) / 1000), MAX_TAKE_MS / 1000) : 0

  // A new phrase: forget the old take.
  useEffect(() => {
    rec.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [km])

  const playingTake = useRef(false)
  playingTake.current = you.playing || both.playing
  useEffect(
    () => () => {
      if (playingTake.current) stopAudio() // the take is about to be revoked
    },
    [rec.url],
  )

  const startRecording = () => {
    stopAudio()
    rec.start()
  }

  const recording = rec.state === 'recording'
  const iconSize = compact ? 18 : 20

  return (
    <section aria-label={S.title} className={cn('flex w-full flex-col gap-3', !bare && 'rounded-2xl bg-surface-2/60', bare ? '' : compact ? 'p-3' : 'p-4')}>
      {!compact && !bare && (
        <div className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-muted">
          <Mic size={14} aria-hidden /> {S.title}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {recording ? (
          <Pill onClick={rec.stop} label={S.stopLabel(seconds)} tone="danger" className="animate-pulse-ring">
            <Square size={iconSize - 4} fill="currentColor" aria-hidden />
            {S.stop} <span className="tabular-nums">{S.seconds(seconds)}</span>
          </Pill>
        ) : rec.state === 'asking' ? (
          <>
            <span role="status" className="inline-flex min-h-11 items-center gap-2 text-[15px] font-medium text-muted">
              <Mic size={iconSize} className="animate-pulse" aria-hidden /> {S.asking}
            </span>
            <Pill onClick={rec.stop} label={S.cancelAskLabel}>
              {S.cancelAsk}
            </Pill>
          </>
        ) : rec.state === 'ready' && rec.url ? (
          <>
            <Pill onClick={() => void playSequence([model, rec.url!], seqKey)} label={S.bothLabel} tone="accent" active={both.playing}>
              {both.playing ? <Volume2 size={iconSize} aria-hidden /> : <Play size={iconSize} fill="currentColor" aria-hidden />}
              {S.both}
            </Pill>
            <Pill onClick={() => void playAudio(model)} label={S.modelLabel} active={modelAudio.playing && !both.playing}>
              <Volume2 size={iconSize - 2} aria-hidden /> {S.model}
            </Pill>
            <Pill onClick={() => void playAudio(rec.url!)} label={S.youLabel} active={you.playing && !both.playing}>
              <User size={iconSize - 2} aria-hidden /> {S.you}
            </Pill>
            <Pill onClick={startRecording} label={S.again}>
              <RotateCcw size={iconSize - 2} aria-hidden /> {S.again}
            </Pill>
          </>
        ) : (
          <Pill onClick={startRecording} label={S.recordLabel} tone="accent">
            <Mic size={iconSize} aria-hidden /> {S.record}
          </Pill>
        )}
      </div>

      {rec.state === 'error' && rec.error ? (
        <p role="alert" className="text-[14px] text-again">
          {S.errors[rec.error]}
        </p>
      ) : rec.state === 'idle' && !compact ? (
        <p className="text-[14px] text-muted">{S.hint}</p>
      ) : null}
    </section>
  )
}

function Pill({
  children,
  onClick,
  label,
  tone = 'soft',
  active,
  className,
}: {
  children: ReactNode
  onClick: () => void
  label: string
  tone?: 'accent' | 'soft' | 'danger'
  active?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-[15px] font-semibold select-none',
        'transition-[filter,background-color,color,transform] duration-150 active:scale-[0.98]',
        tone === 'accent' && 'bg-accent text-accent-fg hover:brightness-105',
        tone === 'danger' && 'bg-again-soft text-again',
        tone === 'soft' && (active ? 'bg-accent-soft text-accent' : 'bg-surface text-fg hover:bg-line/60'),
        className,
      )}
    >
      {children}
    </button>
  )
}
