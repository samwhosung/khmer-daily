import { Play, Volume2 } from 'lucide-react'
import { useAudio } from '../../lib/audio'
import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'

/** A small "▶ woman" / "▶ man" pill: one word in one voice. Pulses while it plays. */
export function VoicePlay({ src, voice, word, className }: { src: string; voice: 'f' | 'm'; word: string; className?: string }) {
  const { playing, play } = useAudio(src)
  const t = useT('enapp').sounds
  return (
    <button
      type="button"
      aria-label={t.hearVoice[voice](word)}
      onClick={(e) => {
        e.stopPropagation()
        void play()
      }}
      className={cn(
        'relative inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[14px] font-medium transition-colors before:absolute before:inset-x-0 before:-inset-y-1',
        playing ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-muted hover:text-fg',
        className,
      )}
    >
      {playing ? <Volume2 size={15} aria-hidden /> : <Play size={14} aria-hidden fill="currentColor" />}
      {t.voiceShort[voice]}
    </button>
  )
}
