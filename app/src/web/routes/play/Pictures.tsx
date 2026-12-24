import { useEffect, useMemo, useState } from 'react'
import { Check, X } from 'lucide-react'
import { Art } from '../../components/Art'
import { PlayGate } from '../../components/play/PlayGate'
import { Round } from '../../components/play/Round'
import { RoundEnd } from '../../components/play/RoundEnd'
import { useRoundSound } from '../../components/play/useRoundSound'
import { useEndActions, useProgress, useRounds } from '../../components/play/useRounds'
import { Roman } from '../../components/RomanText'
import { endPhrase } from '../../components/study/endPicks'
import { SideHeading } from '../../components/study/SideHeading'
import { SoundTrouble } from '../../components/study/SoundTrouble'
import { useTapGuard } from '../../components/ui/ActionBar'
import { PlayButton } from '../../components/ui/PlayButton'
import { useLeave } from '../../components/ui/useLeave'
import { useScrollTo } from '../../components/ui/useScrollTo'
import { drawingOf } from '../../lib/art'
import { playAudio, stopAudio } from '../../lib/audio'
import { cn } from '../../lib/cn'
import { useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import type { PlayData } from '../../lib/play/data'
import { dealPictures, type Question } from '../../lib/play/pictures'
import { useSettings } from '../../lib/settings'

/** Pictures: a voice says a line, he taps its drawing out of four. */
export default function Pictures() {
  return <PlayGate game="pictures">{(d) => <Play {...d} />}</PlayGate>
}

function Play({ deck, met, clear }: PlayData) {
  const { items, n, again } = useRounds('pictures', (used, rng) => dealPictures({ deck, met, clear: clear ?? new Set(), svg: drawingOf }, used, rng))
  return <Questions key={n} questions={items} onAgain={again} />
}

function Questions({ questions, onAgain }: { questions: Question[]; onAgain: () => void }) {
  const t = useT('play')
  const { pictures: what } = useT('stumbles')
  const { face, targetLang } = useFace()
  const [{ autoplay }] = useSettings()
  const { at, item, right, missed, answer } = useProgress('pictures', questions, (q) => q.note.id)
  /** The drawing he tapped. */
  const [picked, setPicked] = useState<string | null>(null)
  const answerText = useScrollTo(picked !== null)
  useRoundSound(useMemo(() => questions.map((q) => q.note.audio), [questions]))
  const leave = useLeave('/')
  const end = useEndActions(onAgain)
  const tap = useTapGuard(String(at))

  const audio = item?.note.audio
  useEffect(() => {
    if (audio && autoplay) void playAudio(audio)
    else stopAudio()
  }, [at, audio, autoplay])

  if (!item)
    return <RoundEnd title={t.round.score(right, questions.length)} missed={missed.flatMap((q) => endPhrase(q.note, 'listen') ?? [])} actions={end} />

  const { note, options } = item
  const pick = (id: string) => {
    if (picked) return
    setPicked(id)
    if (autoplay) void playAudio(note.audio)
  }
  const next = () => {
    setPicked(null)
    answer(picked === note.id)
  }
  return (
    <Round
      name={t.strip.pictures}
      tone="theirs"
      step={at}
      done={at}
      of={questions.length}
      onClose={leave}
      big={picked ? { label: t.round.next, run: next } : null}
    >
      <div data-item={note.id} className="flex w-full max-w-sm flex-col items-center text-center short:max-w-[18.5rem] tiny:-mb-3 tiny:max-w-64 low:landscape:max-w-md">
        <SideHeading>{what}</SideHeading>
        {/* On a short phone and with big phone text the line stands beside the button and the drawings are smaller, so that all four are in sight. */}
        <div className="flex flex-col items-center gap-3 short:flex-row low:gap-4">
          <PlayButton src={note.audio} size="lg" variant="ink" className="[--kd-ring:10px]" />
          {/* What to do, once a round, as Comebacks has it. The heading has said it to a screen reader. */}
          {at === 0 && <p aria-hidden className="text-[16px] font-semibold short:max-w-40 short:text-left short:leading-snug low:max-w-32 low:text-[15px]">{what}</p>}
        </div>
        <SoundTrouble files={[note.audio]} />
        <div className="mt-5 grid w-full grid-cols-2 gap-3 short:mt-3 tiny:gap-2 low:max-w-40 low:landscape:max-w-none low:landscape:grid-cols-4">
          {options.map((o, i) => {
            const correct = o.id === note.id
            const mark = picked && (correct ? t.pictures.rightAnswer : o.id === picked && t.pictures.yourAnswer)
            return (
              <button
                key={o.id}
                type="button"
                aria-label={[t.pictures.picture(i + 1), mark].filter(Boolean).join(' ')}
                {...tap(() => pick(o.id))}
                className={cn(
                  'relative aspect-square rounded-card p-3 low:p-1.5 transition-[opacity,box-shadow,transform] duration-200 select-none',
                  // Marked as in the price drill: green with a check, red with a cross, and the others pale.
                  !mark ? 'ring-1 ring-line' : correct ? 'ring-[3px] ring-good' : 'ring-[3px] ring-again',
                  picked ? !mark && 'opacity-45' : 'hover:bg-surface-2 active:scale-[0.97]',
                )}
              >
                <Art noteId={o.id} className="size-full" />
                {mark && (
                  <span aria-hidden className={cn('absolute -right-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full text-bg ring-2 ring-bg', correct ? 'bg-good' : 'bg-again')}>
                    {correct ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}
                  </span>
                )}
              </button>
            )
          })}
        </div>
        {/* Its place is kept, so the drawings stay where they are. */}
        <div ref={answerText} role="status" className="scroll-mb-4 mt-4 min-h-20 short:mt-3 short:min-h-16 tiny:mt-2">
          {picked && (
            <div className="animate-fade">
              <Roman r={note.r} lang={targetLang} size="text-[22px]" small="text-[19px]" />
              <div className="mt-0.5 text-[16px] leading-snug text-muted khmer:text-[18px] khmer:text-fg">{face(note).meaning}</div>
            </div>
          )}
        </div>
      </div>
    </Round>
  )
}
