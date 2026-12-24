import { Play, Volume2 } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useAudio, useSequence } from '../../lib/audio'
import { useT } from '../../lib/i18n'

type Size = 'xl' | 'lg' | 'md' | 'sm'

/** `--kd-ring` is how far the "playing" halo spreads (app.css kd-pulse): 18px, or 10px round a small button. Where there's little height (`low`) the big ones are smaller. */
const sizes: Record<Size, { box: string; icon: number }> = {
  xl: { box: 'size-28 low:size-18', icon: 44 },
  lg: { box: 'size-16 low:size-12 low:[--kd-ring:10px]', icon: 28 },
  md: { box: 'size-11 [--kd-ring:10px]', icon: 20 },
  sm: { box: 'size-9 [--kd-ring:10px]', icon: 16 },
}

/** A 36px pill or button that takes taps like a 44px one. */
export const TAP_44 = "relative before:absolute before:-inset-1 before:content-['']"

interface PlayProps {
  size?: Size
  label?: string
  /** 'ink': somebody else's voice, on a study card (decisions/0024); orange is the learner's. */
  variant?: 'accent' | 'soft' | 'ink'
  className?: string
}

/** The round play button's look: pulses while `playing`. Exported for buttons that start something else (a turn card's conversation). */
export function RoundPlay({ playing, onPlay, size = 'md', label, variant = 'accent', className }: PlayProps & { playing: boolean; onPlay: () => void }) {
  const t = useT('common')
  const name = label ?? t.playAudio
  const s = sizes[size]
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      onClick={(e) => {
        e.stopPropagation()
        onPlay()
      }}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full transition-transform duration-150 active:scale-95',
        variant === 'accent' ? 'bg-accent text-accent-fg' : variant === 'ink' ? 'bg-fg text-bg [--kd-ring-color:var(--kd-fg)]' : 'bg-surface-2 text-fg hover:bg-line',
        playing && 'animate-pulse-ring',
        size === 'sm' && TAP_44,
        s.box,
        className,
      )}
    >
      {playing ? <Volume2 size={s.icon} strokeWidth={2.2} /> : <Play size={s.icon} strokeWidth={2.2} className="translate-x-[6%]" fill="currentColor" />}
    </button>
  )
}

/** The "🐢 slow" pill's look. */
function SlowPill({ playing, onPlay, label, className }: { playing: boolean; onPlay: () => void; label?: string; className?: string }) {
  const t = useT('common')
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        onPlay()
      }}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium transition-colors',
        TAP_44,
        playing ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-muted hover:text-fg',
        className,
      )}
    >
      <span aria-hidden>🐢</span> {t.slow}
    </button>
  )
}

/**
 * Round play button bound to the shared audio player.
 * Pulses while its `src` is playing.
 */
export function PlayButton({ src, ...props }: PlayProps & { src: string }) {
  const { playing, play } = useAudio(src)
  return <RoundPlay {...props} playing={playing} onPlay={() => void play()} />
}

/** Small "🐢 slow" pill that plays the slow recording. */
export function SlowButton({ src, className }: { src: string; className?: string }) {
  const { playing, play } = useAudio(src)
  return <SlowPill playing={playing} onPlay={() => void play()} className={className} />
}

/** Round play button for a whole conversation: its clips in order. Pulses until the last one ends. */
export function SequencePlayButton({ files, seqKey, ...props }: PlayProps & { files: string[]; seqKey?: string }) {
  const { playing, play } = useSequence(files, seqKey)
  return <RoundPlay {...props} playing={playing} onPlay={() => void play()} />
}

/** "🐢 slow" pill for a whole conversation (the slow clips in order). */
export function SequenceSlowButton({ files, seqKey, label, className }: { files: string[]; seqKey?: string; label?: string; className?: string }) {
  const { playing, play } = useSequence(files, seqKey)
  return <SlowPill playing={playing} onPlay={() => void play()} label={label} className={className} />
}
