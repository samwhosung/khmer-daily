import { Play, Volume2 } from 'lucide-react'
import { useArt, useDrawings } from '../lib/art'
import { useAudio, useSequence } from '../lib/audio'
import { cn } from '../lib/cn'
import { useFace } from '../lib/course'
import { useT } from '../lib/i18n'
import { Art } from './Art'
import { Roman } from './RomanText'
import { phraseKey, type EndPhrase } from './study/endPicks'

/**
 * Drawing, romanization, meaning: a tap anywhere on the row plays it. `indent` keeps the drawing's place when it has none.
 * `to`: the line it answers, small above it and heard first.
 */
export function HearRow({ phrase, big, indent, to }: { phrase: EndPhrase; big?: boolean; indent?: boolean; to?: EndPhrase['to'] }) {
  const { svg } = useArt(phrase.noteId ?? '')
  const alone = useAudio(phrase.audio)
  const after = useSequence(to ? [to.audio, phrase.audio] : [])
  const { playing, play } = to ? after : alone
  const { face, targetLang } = useFace()
  const t = useT('phrases').note
  const Icon = playing ? Volume2 : Play
  return (
    <button
      type="button"
      onClick={() => void play()}
      aria-label={`${t.hear(to ? `${to.r} ${phrase.r}` : phrase.r)}. ${face(phrase).meaning}`}
      className={cn(
        // Very big phone text leaves a narrow row: its room goes to the words.
        'flex w-full items-center gap-3 rounded-2xl px-3 text-left transition-colors hover:bg-surface-2 max-[259px]:gap-2 max-[259px]:px-1',
        big ? 'py-2' : 'min-h-14 py-1.5',
      )}
    >
      {phrase.noteId && svg ? <Art noteId={phrase.noteId} className={big ? 'size-16 short:size-14' : 'size-11 max-[259px]:hidden'} /> : indent && <span aria-hidden className="size-11 shrink-0 max-[259px]:hidden" />}
      <span className="min-w-0 flex-1">
        {to && (
          <span lang={targetLang} className="block text-[13px] leading-snug text-muted">
            {to.r}
          </span>
        )}
        <Roman r={phrase.r} lang={targetLang} size={big ? 'text-[20px]' : 'text-[17px]'} small={big ? 'text-[17px]' : 'text-[15px]'} />
        <span className="block text-[15px] leading-snug text-muted khmer:text-[17px] khmer:text-fg">{face(phrase).meaning}</span>
      </span>
      <span aria-hidden className={cn('flex size-9 shrink-0 items-center justify-center rounded-full', playing || big ? 'bg-accent-soft text-accent' : 'bg-surface-2')}>
        <Icon size={16} strokeWidth={2.2} fill={playing ? 'none' : 'currentColor'} className={playing ? '' : 'translate-x-[6%]'} />
      </span>
    </button>
  )
}

/** Phrases to hear once more, under a small heading: what he missed. `tight`: a short phone has room for two, next to what follows. */
export function OnceMore({ phrases, tight, className }: { phrases: EndPhrase[]; tight?: boolean; className?: string }) {
  const t = useT('study').end
  const svg = useDrawings()
  if (!phrases.length) return null
  const drawings = phrases.some((p) => p.noteId && svg[p.noteId])
  return (
    <section aria-labelledby="once-more" className={cn('w-full', className)}>
      <h2 id="once-more" className="mb-1 px-3 max-[259px]:px-1 text-left text-[13px] font-semibold text-muted">
        {t.onceMore}
      </h2>
      <ul>
        {phrases.map((p, i) => (
          <li key={phraseKey(p)} className={cn(tight && i > 1 && '[@media_(max-height:656px)]:hidden khmer:[@media_(max-height:719px)]:hidden')}>
            <HearRow phrase={p} indent={drawings} to={p.to} />
          </li>
        ))}
      </ul>
    </section>
  )
}
