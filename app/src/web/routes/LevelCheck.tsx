import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { X } from 'lucide-react'
import { cardId, courseOf, cueFor, levelSkips, type Course, type Note } from '@shared/content'
import { startArt } from '../lib/art'
import { playAudio, prefetch, stopAudio } from '../lib/audio'
import { cn } from '../lib/cn'
import { recordEvent } from '../lib/events'
import { useFace } from '../lib/course'
import { useT } from '../lib/i18n'
import { beginning, checkAdvice, checkSample, hasCheck, levelOf, levelOptions, levelsOf, roughly, setLevel, skipCount, unknownAmong } from '../lib/level'
import { firstRunStore } from '../lib/intro'
import { useSettings } from '../lib/settings'
import { useStudyData, type StudyData } from '../lib/scheduler'
import { DeckError } from '../components/DeckError'
import { Button, Spinner } from '../components/ui/Button'
import { IconButton } from '../components/ui/IconButton'
import { CueLine } from '../components/study/CardCue'
import { SaidFront, SideHeading } from '../components/study/SideHeading'
import { SoundTrouble } from '../components/study/SoundTrouble'
import { TaskHead } from '../components/study/TaskHead'
import { ActionBar } from '../components/ui/ActionBar'
import { isKeyboardControl } from '../components/ui/keys'
import { PlayButton, SlowButton } from '../components/ui/PlayButton'
import { useFocusFirst } from '../components/ui/useFocusFirst'
import { useSettled } from '../components/ui/useSettled'

/**
 * The starting level's quick check: about a dozen phrases from what the level skips. "Didn't
 * know" lines that phrase up first in the new cards at once (a prioritize event), so leaving
 * halfway keeps what was found, the easiest first. Nothing else is recorded.
 */
export default function LevelCheck() {
  const data = useStudyData()
  const navigate = useNavigate()
  const t = useT('today').check
  useEffect(() => stopAudio, [])
  if (data) return <Checks data={data} />
  return (
    <Centered>
      <DeckError also={<Button variant="ghost" onClick={() => navigate('/')}>{t.backToToday}</Button>}>
        <Spinner className="size-6 text-faint" />
      </DeckError>
    </Centered>
  )
}

/** The check of his level, then of the next one if he goes on. */
function Checks({ data }: { data: StudyData }) {
  const navigate = useNavigate()
  const t = useT('today').check
  const course = courseOf(data.deck)
  const done = useCallback(() => {
    // In the first run, the level is settled now: on to what comes after it, also after a reload on the way.
    firstRunStore.set({ step: 'topics' })
    navigate('/', { replace: true })
  }, [navigate])
  /**
   * The level being checked. It only becomes his when he says so at the end: leaving halfway keeps
   * the one he had. So it's kept here, not read from the settings after the start.
   */
  const [level, setChecking] = useState(() => levelOf(data.settings, course))
  /** The level he just passed, if he went on to check the next one: its phrases aren't asked again. */
  const [passed, setPassed] = useState(0)
  // Sampled once per visit: answering changes the states, which must not reshuffle the check.
  const [seed] = useState(() => Date.now())
  const check = useMemo(() => {
    const notes = checkSample(data.deck, data.states, level, 12, seed, passed)
    return {
      notes,
      skips: skipCount(data.deck, data.states, level, passed),
      brings: skipCount(data.deck, data.states, level, level - 1),
      brought: notes.filter((n) => !levelSkips(data.deck, n, level - 1)),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deliberately not on `data`: see above
  }, [level, passed, seed])

  if (!hasCheck(level) || check.notes.length === 0)
    return (
      <Centered>
        <p className="max-w-xs text-[16px] text-muted">
          {!hasCheck(level) ? t.fromBeginning : t.nothingLeft}
        </p>
        <Button variant="secondary" onClick={done}>
          {t.backToToday}
        </Button>
      </Centered>
    )
  const higher = levelsOf(data.deck).find((l) => l.level === level + 1)
  const keep = (chosen: number) => {
    if (chosen !== levelOf(data.settings, course)) setLevel(chosen, course)
  }
  const checkHigher = () => {
    keep(level) // he passed this one
    setPassed(level)
    setChecking(level + 1)
  }
  const finish = (chosen: number) => {
    keep(chosen)
    // "Start from hello" is what that level says: what he missed comes in after it.
    const hello = chosen === 0 && level > 0 ? beginning(data.deck, data.states) : null
    if (hello) void recordEvent({ cardId: cardId(hello.id, 'listen'), kind: 'prioritize' })
    done()
  }
  return <Check key={level} notes={check.notes} skips={check.skips} brings={check.brings} brought={check.brought} level={level} askedAt={seed - level * 100} course={course} higher={higher?.title} onHigher={checkHigher} onFinish={finish} onLeave={done} />
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-bg px-8 text-center">{children}</div>
}

interface CheckProps {
  notes: Note[]
  /** How many phrases the check stands for: the untouched ones this level leaves out. */
  skips: number
  /** How many of them the level below brings back. */
  brings: number
  /** The ones among `notes` that it brings back. */
  brought: Note[]
  level: number
  /** The last one lined up is the first to come. So each miss is dated a little before the one asked before it, from here. */
  askedAt: number
  course: Course
  /** The next level's title, if there is one. */
  higher?: string
  onHigher: () => void
  /** Start at this level. */
  onFinish: (level: number) => void
  /** ✕: his level stays what it was. */
  onLeave: () => void
}

function Check({ notes, askedAt, onLeave, ...end }: CheckProps) {
  const [at, setAt] = useState(0)
  const [shown, setShown] = useState(false)
  const [knew, setKnew] = useState<Note[]>([])
  const { face, targetLang } = useFace()
  const t = useT('today').check
  const cards = useT('cards')
  const note = notes[at] as Note | undefined
  const [{ autoplay }] = useSettings()

  useEffect(() => prefetch(notes.flatMap((n) => [n.audio, n.audioSlow])), [notes])
  useEffect(() => {
    if (note) void (autoplay ? playAudio(note.audio) : Promise.resolve()).then(startArt) // in the first run they wait for it
  }, [note, autoplay])
  // On a small phone, or with big phone text, it's below the two sound buttons: he can't say whether he knew it unseen.
  const meaning = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (shown) meaning.current?.scrollIntoView({ block: 'nearest' })
  }, [shown])

  const answer = useCallback(
    (known: boolean) => {
      if (!note || !shown) return
      if (known) setKnew((k) => [...k, note])
      else void recordEvent({ cardId: cardId(note.id, 'listen'), kind: 'prioritize', at: askedAt - at })
      setShown(false)
      setAt((a) => a + 1)
    },
    [note, shown, at, askedAt],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      if (e.key === ' ' && !shown) {
        if (isKeyboardControl(e.target)) return // Play again, slow, End check
        e.preventDefault()
        setShown(true)
      } else if (e.key === '1') answer(false)
      else if (e.key === '2') answer(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shown, answer])

  if (!note) return <CheckEnd knew={knew} total={notes.length} {...end} />
  const hear = cueFor(note, 'listen', () => undefined)?.line

  return (
    <div className="fixed inset-0 flex flex-col bg-bg">
      <TaskHead task="listen" answered={shown}>
        <header className="shrink-0 pt-safe">
          <div className="h-[3px] bg-surface-2" role="progressbar" aria-label={t.progress} aria-valuemin={0} aria-valuemax={notes.length} aria-valuenow={at}>
            <div className="h-full rounded-r-full bg-accent transition-[width] duration-300 ease-out" style={{ width: `${(at / notes.length) * 100}%` }} />
          </div>
          <div className="mx-auto flex h-14 max-w-2xl items-center gap-1 px-2">
            <IconButton label={t.end} onClick={onLeave}>
              <X size={22} />
            </IconButton>
            <div className="flex-1 text-center text-[13px] text-muted tabular-nums">
              <span className="font-semibold text-fg">{t.title}</span> · {at + 1} / {notes.length}
            </div>
            <span aria-hidden className="size-11" />
          </div>
        </header>
      </TaskHead>

      {/* A new one for each phrase, so that it starts at the top again. */}
      <main key={note.id} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex min-h-full max-w-md flex-col items-center px-5 pb-6 pt-6 animate-fade low:pb-3 low:pt-4">
          <SideHeading>
            <SaidFront note={note} kind="listen" />
          </SideHeading>
          {hear && <CueLine>{hear}</CueLine>}
          {/* Side by side on a short phone, so that what's under it is in sight. */}
          <div className="mt-6 flex flex-col items-center gap-4 short:mt-4 short:flex-row low:mt-3">
            <PlayButton src={note.audio} size="xl" variant="ink" label={t.playAgain} className="short:size-20 tiny:size-16" />
            <SlowButton src={note.audioSlow} />
          </div>
          <SoundTrouble files={[note.audio, note.audioSlow]} className="-mb-4 mt-2" />
          {shown && (
            <div ref={meaning} role="status" className="mt-8 flex flex-col items-center text-center animate-rise low:mt-3">
              <div lang={targetLang} className="text-[26px] font-bold leading-tight tracking-tight text-accent low:text-[22px]">
                {note.r}
              </div>
              <div className="mt-1 text-[18px] khmer:text-[20px]">{face(note).meaning}</div>
            </div>
          )}
        </div>
      </main>

      <ActionBar
        step={at}
        big={{ label: cards.show.listen, run: () => setShown(true) }}
        answers={
          shown
            ? [
                { label: t.didntKnow, tone: 'again', run: () => answer(false) },
                { label: t.knewIt, tone: 'good', run: () => answer(true) },
              ]
            : null
        }
        answersLabel={cards.tasks.listen.back}
      />
    </div>
  )
}

function CheckEnd({ knew: known, total, skips, brings, brought, level, course, higher, onHigher, onFinish }: Omit<CheckProps, 'notes' | 'askedAt' | 'onLeave'> & { knew: Note[]; total: number }) {
  const t = useT('today').check
  const done = useT('common').done
  const title = useFocusFirst()
  const settled = useSettled('end')
  const knew = known.length
  const missed = total - knew
  const advice = checkAdvice(knew, total)
  const lower = levelOptions(course).find((l) => l.level === level - 1)
  // A step down can bring back a thousand phrases: whoever knew most of these decides, with both ways side by side. Most of
  // what it brings back, too: from a high level the misses are often all in there, and then the step down is right.
  const either = advice === 'lower' && knew > total / 2 && brought.filter((n) => known.includes(n)).length > brought.length / 2
  const unknown = unknownAmong(skips, missed, total)
  // The suggestion, if there is one, is the big button; staying is the second.
  const other =
    advice === 'lower' && lower
      ? { label: t.startAt(lower.title), run: () => onFinish(lower.level) }
      : advice === 'higher' && higher
        ? { label: t.checkNext(higher), run: onHigher }
        : null
  return (
    <div className="fixed inset-0 overflow-y-auto bg-bg">
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col px-6 pt-safe pb-safe">
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center animate-rise low:py-4">
          {/* With big phone text the buttons need its room. */}
          <div className="text-[56px] leading-none low:hidden" aria-hidden>
            {advice === 'lower' ? '🌱' : missed ? '👍' : '🎉'}
          </div>
          {advice === 'lower' ? (
            <>
              <h1 ref={title} tabIndex={-1} className="mt-4 text-[26px] font-bold leading-tight tracking-tight text-balance outline-none">
                {t.knowsSome(knew)}
              </h1>
              <p className="mt-3 max-w-xs text-[17px] text-balance">{either && lower ? t.either(unknown, lower.title, roughly(brings)) : t.tooHigh(unknown)}</p>
              <p className="mt-2 max-w-xs text-[16px] text-balance text-muted">{either ? t.knowOne : t.missed(missed)}</p>
            </>
          ) : (
            <>
              <h1 ref={title} tabIndex={-1} className="mt-4 text-[17px] font-semibold text-muted outline-none">
                {t.title}
              </h1>
              <p className="mt-1 text-[56px] font-bold leading-none tracking-tight tabular-nums" aria-label={t.score(knew, total)}>
                {knew}
                <span className="text-faint">/{total}</span>
              </p>
              <div className="mt-3 flex max-w-xs flex-col gap-2 text-[16px] text-balance text-muted">
                {missed > 0 && <p>{t.missed(missed)}</p>}
                {other ? <p>{t.tooLow}</p> : !missed && <p>{t.allKnown}</p>}
                {!other && <p>{t.knowOne}</p>}
              </div>
            </>
          )}
        </div>
        <div className={cn('flex flex-col gap-2 pb-6', !settled && 'pointer-events-none')}>
          {other && (
            <Button size="lg" variant={either ? 'secondary' : 'primary'} block onClick={other.run}>
              {other.label}
            </Button>
          )}
          <Button size="lg" variant={either ? 'secondary' : other ? 'ghost' : 'primary'} block onClick={() => onFinish(level)}>
            {other ? t.keepLevel : done}
          </Button>
        </div>
      </div>
    </div>
  )
}
