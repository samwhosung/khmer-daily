import { useEffect, useRef, useState } from 'react'
import { Check, Volume2 } from 'lucide-react'
import type { Deck, Topic } from '@shared/content'
import { playAudio, useAudio } from '../../lib/audio'
import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'
import { IN_APP } from '../../lib/inApp'
import { updateSettings, useSettings } from '../../lib/settings'
import { yesWords, type Learner } from '../../lib/yes'
import { LeaveLine } from '../leave/LeaveLine'
import { TopicPicker } from '../topics/TopicPicker'
import { Button } from '../ui/Button'
import { useSettled } from '../ui/useSettled'
import { Frame, type Place } from './Frame'
import { OtherAppLine } from './OtherAppLine'
import { SignInLine } from './SignInLine'

/** Long enough to hear the word and see which one he took. */
const HEAR_MS = 900

/** Khmer Daily: baat or jaa? One tap says it, keeps it and goes on; the loudspeaker only says it. His first Khmer word. Without its sound while the phrases are on their way. */
export function YesStep({ deck, place, onNext }: { deck: Deck | undefined; place: Place; onNext: () => void }) {
  const t = useT('people')
  const [settings] = useSettings()
  // Back here from the next step, his pick shows; on the first visit nothing does.
  const [picked, setPicked] = useState<Learner | null>(settings.learner ?? null)
  const [going, setGoing] = useState(false)
  const words = yesWords(deck)
  const go = useRef(onNext)
  go.current = onNext
  useEffect(() => {
    if (!going) return
    const timer = setTimeout(() => go.current(), HEAR_MS)
    return () => clearTimeout(timer)
    // Changed his mind within the moment: it starts over.
  }, [going, picked])
  const pick = (learner: Learner) => {
    setPicked(learner)
    setGoing(true)
    updateSettings({ learner })
    if (words[learner].audio) void playAudio(words[learner].audio)
  }
  return (
    <Frame {...place} title={t.whichYes(words.man.r, words.woman.r)}>
      <div className="mt-6 grid grid-cols-2 gap-3 short:mt-4">
        {(['man', 'woman'] as const).map((who) => {
          const on = picked === who
          const { r, audio } = words[who]
          return (
            <div key={who} className="relative">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => pick(who)}
                className={cn(
                  'flex h-full min-h-36 w-full flex-col items-center justify-center gap-1 rounded-card px-3 pb-12 pt-3 transition-[background-color,box-shadow,transform] active:scale-[0.98] short:min-h-32',
                  on ? 'bg-accent-soft ring-2 ring-accent' : 'bg-surface ring-1 ring-line hover:bg-surface-2',
                )}
              >
                {on && <Check size={20} aria-hidden className="absolute right-3 top-3 text-accent" />}
                <span className="text-[32px] font-bold leading-tight tracking-tight text-accent">{r}</span>
                <span className="text-[15px] text-muted">{who === 'man' ? t.forMen : t.forWomen}</span>
              </button>
              {/* A button of its own: whoever wants to hear both first hasn't said which one is his. */}
              {audio && <HearWord word={r} audio={audio} />}
            </div>
          )
        })}
      </div>
      <div className="mt-auto flex flex-col items-center pt-3 text-[14px] text-muted">
        {place.first && IN_APP ? <LeaveLine /> : <SignInLine first={place.first} />}
        <OtherAppLine />
      </div>
    </Frame>
  )
}

function HearWord({ word, audio }: { word: string; audio: string }) {
  const { hearWord } = useT('stumbles')
  const { playing, play } = useAudio(audio)
  return (
    <button
      type="button"
      aria-label={hearWord(word)}
      onClick={() => void play()}
      className={cn('absolute inset-x-0 bottom-1.5 mx-auto flex size-11 items-center justify-center rounded-full transition-colors hover:bg-surface-2', playing ? 'text-accent' : 'text-muted')}
    >
      <Volume2 size={22} aria-hidden />
    </button>
  )
}

/** What he needs it for: any number of topics, or none. */
export function TopicsStep({ topics, place, onNext }: { topics: Topic[]; place: Place; onNext: () => void }) {
  const t = useT('people').topics
  const next = useT('intro').next
  const [settings] = useSettings()
  const [picked, setPicked] = useState<string[]>(settings.topics ?? [])
  const settled = useSettled('topics')
  return (
    <Frame
      {...place}
      onBack={
        place.onBack &&
        (() => {
          updateSettings({ topics: picked }) // still ticked when he comes back
          place.onBack?.()
        })
      }
      title={t.title}
      ready={settled}
      footer={
        <div className="mx-auto max-w-md px-5 pb-safe">
          <Button
            size="lg"
            block
            className="mb-4 short:mb-3"
            onClick={() => {
              updateSettings({ topics: picked })
              onNext()
            }}
          >
            {picked.length ? next : t.everyday}
          </Button>
        </div>
      }
    >
      <p className="mb-3 mt-1 text-[14px] text-muted short:mb-1.5 short:text-[13px] short:leading-tight">{t.pick}</p>
      {/* All of them in sight on a small phone: into the frame's room at the bottom. */}
      <div className="short:-mb-3">
        <TopicPicker topics={topics} picked={picked} onChange={setPicked} />
      </div>
    </Frame>
  )
}
