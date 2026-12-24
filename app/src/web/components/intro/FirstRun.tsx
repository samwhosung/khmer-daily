import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router'
import type { Rating } from '@shared/api'
import { cardId, cueFor, noteAudio, SAY_LEVEL, type Note, type Topic } from '@shared/content'
import { APP_COURSE } from '../../lib/app'
import { startArt } from '../../lib/art'
import { playAudio, prefetch, stopAudio } from '../../lib/audio'
import { cn } from '../../lib/cn'
import { getNote, useDeck } from '../../lib/content'
import { useFace } from '../../lib/course'
import { requestPersistence } from '../../lib/db'
import { recordEvent, useEventLog } from '../../lib/events'
import { useT } from '../../lib/i18n'
import { firstRunDue, firstRunOpen, firstRunStore, markIntroSeen, type FirstRunStep } from '../../lib/intro'
import { IN_APP } from '../../lib/inApp'
import { firstPhrase, hasCheck, levelOf } from '../../lib/level'
import { useStudyData, type StudyData } from '../../lib/scheduler'
import { session } from '../../lib/session'
import { fillSettings, settingsStore, useSettings } from '../../lib/settings'
import { useStore } from '../../lib/store'
import { topicsOf } from '../../lib/topics'
import { DeckError } from '../DeckError'
import { PhraseTop } from '../PhraseTop'
import { LeaveLine } from '../leave/LeaveLine'
import { LevelPicker } from '../level/LevelPicker'
import { CardCue } from '../study/CardCue'
import { ListenFront, SayFront } from '../study/CardFaces'
import { RatingBar } from '../study/RatingBar'
import { SaidBack, SideHeading } from '../study/SideHeading'
import { TaskLine } from '../study/TaskHead'
import { Button, Spinner } from '../ui/Button'
import { useSettled } from '../ui/useSettled'
import { TopicsStep, YesStep } from './AboutYou'
import { Frame, type Place } from './Frame'
import { OtherAppLine } from './OtherAppLine'
import { SignInLine } from './SignInLine'

/** Thinking longer than this is a phone lying on the table (as in a session). */
const MAX_ANSWER_MS = 60_000
/** Closing, it fades out over Today and stays in the way this long, so a second tap can't press what's under it (the tab bar). */
const CLOSE_MS = 400

/**
 * A new person's first minute, over Today: whose yes is his, how much Khmer he knows, what he needs
 * it for, then one phrase as he'll meet them all: heard, then said. (Who understands and can't say it
 * is shown the phrase, as in a session, and then says it.) The cards are real, his first answers, so
 * nothing he does here is for show and the session after it carries on from there.
 * Skip is always there; anyone with an answer or an account never sees any of it (but see firstRunDue). The first two
 * questions don't need the phrases, so on a slow connection he answers them while those load.
 */
export function FirstRun() {
  const [due, setDue] = useState(firstRunDue)
  const { step } = useStore(firstRunStore)
  const { status } = useStore(session)
  // Signing in closes it. A new account that comes with it (firstRunDue) doesn't.
  const [hasAccount] = useState(status === 'signed-in')
  const data = useStudyData()
  const { error } = useDeck()
  const { loaded } = useEventLog()
  const [closing, setClosing] = useState(false)
  // null until the deck is there, then fixed: the dots don't change under him if a newer deck arrives.
  const [topics, setTopics] = useState<Topic[] | null>(null)
  if (data && !topics) setTopics(topicsOf(data.deck))
  const finish = useCallback(() => {
    // Skipped, or never picked any: he isn't someone from before topics, so everyday life it is.
    if (topics?.length !== 0 && !settingsStore.get().value.topics) fillSettings({ topics: [] })
    markIntroSeen()
    setClosing(true)
  }, [topics])
  useEffect(() => {
    if (!closing) return
    const timer = setTimeout(() => setDue(false), CLOSE_MS)
    return () => clearTimeout(timer)
  }, [closing])
  // Not over the message that the phrases won't come, nor when this device's own log couldn't be read.
  const open = due && (hasAccount || status !== 'signed-in') && loaded && !error
  useEffect(() => {
    firstRunOpen.set(open)
    return () => firstRunOpen.set(false)
  }, [open])
  if (!open) return null

  // Until the phrases are here, as if they had topics: nearly always they do.
  const asks: FirstRunStep[] = [...(APP_COURSE === 'km' ? (['yes'] as const) : []), 'level', ...(!topics || topics.length ? (['topics'] as const) : [])]
  // On from the level, and it turns out there are no topics: that's the cards too.
  const at = step === 'cards' || (step === 'topics' && !asks.includes(step)) ? asks.length : Math.max(0, asks.indexOf(step ?? asks[0]))
  // Skip while the word he tapped still plays: what's fading out stays as it is.
  const go = (to: number) => void (closing || firstRunStore.set({ step: asks[to] ?? 'cards' }))
  const place: Place = { at, of: asks.length + 2, first: at === 0, onBack: at > 0 ? () => go(at - 1) : undefined, onSkip: finish }
  const next = () => go(at + 1)
  return createPortal(
    <div className={cn('relative z-50 transition-opacity duration-300 ease-out', closing && 'opacity-0')}>
      {/* Each step fades in: over this, not over Today. */}
      <div className="fixed inset-0 bg-bg" />
      {asks[at] === 'yes' ? (
        <YesStep deck={data?.deck} place={place} onNext={next} />
      ) : asks[at] === 'level' ? (
        <LevelStep place={place} onNext={next} />
      ) : !data || !topics ? (
        <WaitStep place={place} forTopics={asks[at] === 'topics'} />
      ) : asks[at] === 'topics' ? (
        <TopicsStep topics={topics} place={place} onNext={next} />
      ) : (
        <CardSteps data={data} place={place} onDone={finish} />
      )}
      {closing && <div className="fixed inset-0 z-10" />}
    </div>,
    document.body,
  )
}

// ---------------------------------------------------------------- the level (who he is and what for: AboutYou.tsx)

function LevelStep({ place, onNext }: { place: Place; onNext: () => void }) {
  const t = useT('intro')
  const navigate = useNavigate()
  const [settings] = useSettings()
  // Its button is where the last step's was.
  const settled = useSettled('level')
  const go = () => {
    // The first level is ticked already: going on with it is an answer too, and Settings shows it.
    if (settings.levels?.[APP_COURSE] === undefined) fillSettings({ levels: { ...settings.levels, [APP_COURSE]: levelOf(settings) } })
    onNext()
  }
  return (
    <Frame
      {...place}
      title={t.first.level}
      ready={settled}
      footer={
        // Side by side while the words fit; with big phone text one above the other, never off the edge.
        <div className="mx-auto max-w-md px-5 pb-safe">
          <div className="mb-4 flex flex-wrap gap-2 short:mb-3">
            {/* A level above the first skips phrases by the hundred: two minutes to see if it fits. */}
            {hasCheck(levelOf(settings)) && (
              <Button
                variant="secondary"
                size="lg"
                className="h-auto! min-h-14 flex-auto px-4! py-2"
                onClick={() => {
                  onNext()
                  navigate('/level-check')
                }}
              >
                {t.first.check}
              </Button>
            )}
            <Button size="lg" className="h-auto! min-h-14 flex-auto px-4! py-2" onClick={go}>
              {t.next}
            </Button>
          </div>
        </div>
      }
    >
      <div className="mt-5 short:mt-2">
        <LevelPicker intro />
      </div>
      <div className="mt-auto flex flex-col items-center pt-3 short:pt-1 text-[14px] text-muted">
        {/* First: English Daily's first screen is this one, and only this line is for whoever can't read the rest. */}
        {place.first && <OtherAppLine />}
        {place.first && IN_APP ? <LeaveLine /> : <SignInLine first={place.first} />}
      </div>
    </Frame>
  )
}

// ---------------------------------------------------------------- his first phrase, heard and said

/** He was faster than the phrases. When they take long, it says so, with another try. */
function WaitStep({ place, forTopics }: { place: Place; forTopics?: boolean }) {
  const { hear } = useT('intro').first
  const { title } = useT('people').topics
  return (
    <Frame {...place} title={forTopics ? title : hear}>
      <DeckError>
        <div aria-busy className="flex flex-1 items-center justify-center text-faint">
          <Spinner className="size-6" />
        </div>
      </DeckError>
    </Frame>
  )
}

/** A woman's phrases are a deck of their own: this long for it to arrive, then the one that's here will do (at once if hers can't be loaded).
 *  Not shorter: on a slow line the first sound would share it with her phrases, come later still, and in his voice. */
const DECK_WAIT_MS = 12_000

/** "jaa" picked a moment ago: her deck is still on its way, and the first phrase should be in her voice. */
function CardSteps(props: { data: StudyData; place: Place; onDone: () => void }) {
  const { deck, settings } = props.data
  const { missed } = useDeck()
  const [waited, setWaited] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), DECK_WAIT_MS)
    return () => clearTimeout(timer)
  }, [])
  const [started, setStarted] = useState(false)
  const hers = (settings.learner === 'woman') === (deck.learner === 'woman')
  if (!started && (hers || waited || missed)) setStarted(true)
  if (started) return <FirstPhrase {...props} />
  return <WaitStep place={props.place} />
}

function FirstPhrase({ data, place, onDone }: { data: StudyData; place: Place; onDone: () => void }) {
  // Picked once: his answers change the queue it came from.
  const [note] = useState(() => firstPhrase(data.deck, data.states, levelOf(data.settings) === SAY_LEVEL, data.settings.topics))
  const [kind, setKind] = useState<'look' | 'listen' | 'say'>(() => (note && !data.states.has(cardId(note.id, 'listen')) ? 'look' : 'listen'))
  useEffect(() => {
    if (!note) onDone() // nothing new to show (he has been through it all): straight to Today
  }, [note, onDone])
  if (!note) return null
  return (
    <CardStep
      key={kind}
      note={note}
      kind={kind}
      data={data}
      // The cards are no question to go back from: his answers count.
      place={{ ...place, at: place.of - (kind === 'say' ? 1 : 2), onBack: undefined }}
      onNext={() => setKind('say')}
      onAnswer={(rating, durationMs) => {
        if (kind === 'look') return
        void recordEvent({ cardId: cardId(note.id, kind), kind: 'review', rating, durationMs })
        void requestPersistence()
        if (kind === 'listen') setKind('say')
        else onDone()
      }}
    />
  )
}

function CardStep({
  note,
  kind: step,
  data,
  place,
  onNext,
  onAnswer,
}: {
  note: Note
  /** `look`: a first look at the phrase, the answer side with nothing to rate (as in a session). */
  kind: 'look' | 'listen' | 'say'
  data: StudyData
  place: Place
  /** Done with the first look. */
  onNext: () => void
  onAnswer: (rating: Rating, durationMs: number) => void
}) {
  const t = useT('intro').first
  const { tasks, show } = useT('cards')
  const { firstLook } = useT('study')
  const look = step === 'look'
  const kind = look ? 'say' : step
  const { autoplay, showRomanizationOnListen, showKhmerScript } = data.settings
  const [shownAt] = useState(() => Date.now())
  const [revealed, setRevealed] = useState(false)
  // Next, Show the meaning and Got it follow each other in the same place, and his answers are real.
  const settled = useSettled(revealed)
  const answered = useRef(false)
  const voice = noteAudio(note, kind)
  const cue = cueFor(note, kind, (id) => getNote(data.deck, id))

  useEffect(() => {
    if (step !== 'say') {
      prefetch([note.audio, note.audioSlow, note.sayAudio, note.sayAudioSlow].filter((f): f is string => !!f))
      // The drawings have waited for this (lib/content.ts): heard, or it won't play.
      void (autoplay ? playAudio(voice.audio) : Promise.resolve()).then(startArt)
    }
    return stopAudio
    // Once, as the card comes up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const reveal = () => {
    if (!settled) return
    if (look) return onNext()
    setRevealed(true)
    if (autoplay) void playAudio(voice.audio)
  }
  const rate = (rating: Rating) => {
    if (!settled || answered.current) return
    answered.current = true
    // Never below zero: the phone's clock can jump back while the card is up.
    onAnswer(rating, Math.max(0, Math.min(Date.now() - shownAt, MAX_ANSWER_MS)))
  }

  // The keys of a session: Space, then 1 and 2.
  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  keys.current = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || (e.target as HTMLElement | null)?.closest?.('button')) return
    if (e.key === ' ') {
      e.preventDefault()
      if (revealed) rate(3)
      else reveal()
    } else if (revealed && (e.key === '1' || e.key === '2')) rate(e.key === '1' ? 1 : 3)
  }
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  const hint = look ? tasks.look.line : kind === 'listen' ? (revealed ? t.hearAnswer : t.hearHint) : revealed ? t.sayAnswer : null
  return (
    <Frame
      {...place}
      title={step === 'say' ? t.say : t.hear}
      ready={settled}
      footer={
        <>
          {/* Reserved height, so the buttons and the card stay put when the line changes. On a phone held sideways the card needs it. */}
          <p aria-live="polite" className="mx-auto flex min-h-11 max-w-sm items-end justify-center px-5 pb-1 text-center text-[14px] leading-snug text-balance text-muted low:min-h-0 low:pb-0 low:landscape:sr-only">
            {hint}
          </p>
          <RatingBar cardKey={shownAt} revealed={revealed} ready show={show[kind]} onReveal={reveal} onRate={rate} action={look ? { label: firstLook.next, run: reveal } : null} />
        </>
      }
    >
      <div className="flex flex-1 flex-col items-center justify-center py-4 low:py-0">
        {!revealed && <TaskLine task={step} className="mb-6 tiny:mb-3 low:mb-1" />}
        {/* Held sideways or with big phone text, the buttons under the sound need the room more than who says it. */}
        {cue && !revealed && !look && <CardCue cue={cue} className={cn('mb-6 tiny:mb-3', kind === 'listen' ? 'low:hidden' : 'low:mb-1')} />}
        {revealed || look ? (
          <Answer note={note} kind={kind} look={look} script={showKhmerScript} />
        ) : kind === 'listen' ? (
          <ListenFront note={note} spellingShown={showRomanizationOnListen} />
        ) : (
          // Held sideways without its drawing: what to say comes first.
          <div className="low:**:data-art:hidden">
            <SayFront note={note} />
          </div>
        )}
      </div>
    </Frame>
  )
}

/** The answer, bare: the phrase as on every card. Chips and notes can wait for a real session. */
function Answer({ note, kind, look, script }: { note: Note; kind: 'listen' | 'say'; look: boolean; script: boolean }) {
  const f = useFace().face(note)
  const voice = noteAudio(note, kind)
  const heard = kind === 'listen'
  return (
    <div className="relative w-full animate-rise">
      <SideHeading>
        <SaidBack note={note} kind={kind} look={look && 'look'} />
      </SideHeading>
      <PhraseTop drawing={note.id} r={note.r} meaning={f.meaning} script={script && f.script} meaningFirst={heard || look} audio={voice.audio} slow={voice.slow} theirs={heard && !look} />
    </div>
  )
}
