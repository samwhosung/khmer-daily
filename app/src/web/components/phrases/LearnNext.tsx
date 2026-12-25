import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ListStart, Play } from 'lucide-react'
import { isDialogue, type Note } from '@shared/content'
import { useT } from '../../lib/i18n'
import { LEARN_BATCH, leftOutIn, linedUp, lineUp, nextToLearn, undoLineUp, waitingIn } from '../../lib/knowledge'
import { useStudyData, useToday, type TodaySummary } from '../../lib/scheduler'

/** Shares a line with the count under the title: 44px to the finger, one line of text to the eye. */
const BUTTON = '-my-3 inline-flex min-h-11 items-center gap-1.5 font-semibold text-accent'

/** Few enough left of what he lined up that he may want the next ones already. */
const FEW = LEARN_BATCH / 2

/** Where the lined-up phrases (`ids`) come at once: in today's session if it has one of them, or in one on top when today is done. */
export function startAt(today: Pick<TodaySummary, 'counts' | 'catchUp' | 'waiting'> | null, ids: string[]): string | null {
  if (!today) return null
  if (ids.some((id) => today.waiting.has(id))) return '/study'
  const { counts, catchUp } = today
  // Days off to catch up on: nothing on top. Cards that come back in a few minutes don't hold it up.
  return catchUp?.all || counts.new + counts.review + counts.practice ? null : '/study?mode=extra'
}

/** Of its own: working out today's session takes a moment on an old phone, and most lists have nothing lined up. */
function StartNow({ ids }: { ids: string[] }) {
  const start = startAt(useToday().summary, ids)
  const { startNow } = useT('days')
  if (!start) return null
  return (
    <Link to={start} className={BUTTON}>
      <Play size={15} fill="currentColor" aria-hidden />
      {startNow}
    </Link>
  )
}

/**
 * "Learn 10 of these next": the first phrases here he hasn't met go in front of the new ones. From then on
 * it says so until he has started them, with "Start now" and an undo; when only a few are left, with the next ten.
 * Under it, how many his starting level leaves out here: the ten pass over those, so they have a button of their own.
 */
export function LearnNext({ notes }: { notes: Note[] }) {
  const states = useStudyData()?.states
  const t = useT('phrases').learn
  const { learnMore } = useT('today').start
  const [next, tap, waiting, easier, easierNext] = useMemo(() => {
    if (!states) return [[], [], [], [], []]
    const leftOut = leftOutIn(notes, states)
    return [nextToLearn(notes, states), linedUp(notes, states), waitingIn(notes, states), leftOut, nextToLearn(leftOut, states)]
  }, [notes, states])
  const [busy, setBusy] = useState(false)
  const talks = notes.length > 0 && notes.every(isDialogue)
  if (!waiting.length && !next.length) return null
  const run = (fn: () => Promise<unknown>) => () => {
    if (busy) return
    setBusy(true)
    void fn()
      .catch((e: unknown) => console.error('Could not change what comes next', e))
      .finally(() => setBusy(false))
  }
  const learn = (label: string, cards = next) => (
    <button type="button" className={BUTTON} onClick={run(() => lineUp(cards))}>
      <ListStart size={18} className="shrink-0" aria-hidden />
      {label}
    </button>
  )
  // The words between keep the two buttons a finger apart. When only these phrases are left, the first button takes them.
  const leftOut = easier.length > 0 && (
    <span className="mt-1 w-full">
      <span className="block">{t.leftOut(easier.length)}</span>
      {waiting.length <= FEW && next[0] !== easierNext[0] && <span className="mt-1 block max-[319px]:mt-4">{learn(t.leftOutButton(easierNext.length), easierNext)}</span>}
    </span>
  )
  if (!waiting.length)
    return (
      <>
        {learn(t.button(next.length, talks))}
        {leftOut}
      </>
    )
  return (
    <>
      <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-6">
        <span role="status">{t.linedUp(waiting.length, talks)}</span>
        <StartNow ids={waiting} />
        {waiting.length <= FEW && next.length > 0
          ? learn(learnMore(next.length, talks))
          : tap.length > 0 && (
              <button type="button" className={BUTTON} onClick={run(() => undoLineUp(tap))}>
                {t.undo}
              </button>
            )}
      </span>
      {leftOut}
    </>
  )
}
