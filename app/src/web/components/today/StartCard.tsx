import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Play, Sparkles } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'
import { liftGoal, lowerGoal } from '../../lib/lift'
import type { QueueCounts, TodaySummary } from '../../lib/scheduler'
import { useSettings } from '../../lib/settings'
import { useStore } from '../../lib/store'
import { studySession } from '../../lib/studySession'
import { total, type Work } from '../../lib/work'
import { SessionBar } from '../study/StudyTopBar'
import { useTapGuard } from '../ui/ActionBar'
import { Button } from '../ui/Button'
import { useWorkWords } from '../WorkLine'
import type { DayState } from './Greeting'

/** On a catch-up day, the quiet way to take on everything that's waiting instead of today's goal, and back. */
function DoAll({ summary, label, className }: { summary: TodaySummary; label?: string; className?: string }) {
  const t = useT('today').start
  const { work, everything, week, catchUp } = summary
  // Only while reviews are left: with a new phrase or two to go there's nothing to take back.
  const lifted = catchUp?.goal === null && catchUp.all > 0
  // The two stand in the same place: a double tap on one mustn't take it back with the other.
  const tap = useTapGuard(String(lifted))
  if (lifted)
    return (
      <Button variant="ghost" className={cn('text-fg/75', className)} {...tap(lowerGoal)}>
        {t.doFewer}
      </Button>
    )
  // Only when there's more than today's goal: otherwise it would change nothing.
  if (everything <= total(work)) return null
  return (
    <Button variant="ghost" className={cn('text-fg/75', className)} {...tap(() => liftGoal(week[week.length - 1].day))}>
      {label ?? t.doAll(everything)}
    </Button>
  )
}

const DOTS: Record<keyof Work, string> = { new: 'bg-easy', say: 'bg-hard', review: 'bg-good', practice: 'bg-accent' }

/** "3 new phrases · 4 to say for the first time · 11 to review": the end of the session says the same, done. */
function Contents({ summary }: { summary: TodaySummary }) {
  const t = useT('today').start
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[16px]" aria-label={t.breakdown}>
      {useWorkWords(summary.work, 'left').map(({ sort, words }) => (
        <li key={sort} className="flex items-center gap-2">
          <span aria-hidden className={cn('size-2.5 shrink-0 rounded-full', DOTS[sort])} />
          {words}
        </li>
      ))}
    </ul>
  )
}

/**
 * The one big thing on Today: how long it takes, what's in it, and the Start button. Counts phrases, never answers (lib/work.ts).
 */
export function StartCard({ summary, state }: { summary: TodaySummary; state: DayState }) {
  const t = useT('today').start
  const c = useT('counts')
  const { topBar, end } = useT('study')
  const { counts, catchUp, onceMore, almost, everything, extra, minutes } = summary
  const [{ minutesPerDay }] = useSettings()
  const { fullDay } = useT('minutes')
  const session = useStore(studySession)

  if (state === 'done' || state === 'clear') {
    return (
      <section className={cn('rounded-card px-5 pb-5 pt-6 text-center', state === 'done' ? 'bg-good-soft' : 'bg-surface-2')}>
        <div aria-hidden className="text-[44px] leading-none">
          {state === 'done' ? '🎉' : '🌿'}
        </div>
        <h2 className="mt-3 text-[22px] font-bold tracking-tight">{state === 'done' ? t.allDone : t.nothingDue}</h2>
        <p className="mx-auto mt-1 max-w-xs text-[15px] text-fg/75">
          {state === 'clear' ? (extra > 0 ? t.clearBody : end.metEvery) : everything ? c.restTomorrow : c.moreTomorrow}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-1 empty:hidden">
          {/* Nothing new on top while reviews are left over from a catch-up day. */}
          {!everything && extra > 0 && (
            <Link
              to="/study?mode=extra"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-surface px-5 text-[15px] font-semibold transition-colors hover:bg-bg"
            >
              <Sparkles size={18} className="text-accent" aria-hidden />
              {t.learnMore(extra)}
            </Link>
          )}
          <DoAll summary={summary} label={c.restNow} />
        </div>
      </section>
    )
  }

  // He left in the middle: how far he is and how long it still takes. What's in it he read before he started, and
  // the end will say it; a third count in between would only disagree.
  const today = summary.week[summary.week.length - 1].day
  // Not yesterday's: the app may have stayed in the phone's memory overnight, and Continue starts the new day.
  const open = session?.mode === 'normal' && session.steps.length > 0 && session.startedAt >= today ? session : null
  const doAll = <DoAll summary={summary} className="-mb-3 mt-1 w-full" />
  if (open)
    return (
      // In the middle of all of it is when he may find it's too much: the choice stays, both ways.
      <Session counts={counts} title={t.todaysSession} big={c.minutesLeft(minutes)} action={t.continue} below={doAll}>
        <div className="mt-4 flex">
          <SessionBar bar={open.bar} label={topBar.progress} />
        </div>
      </Session>
    )
  if (onceMore)
    return (
      <Session counts={counts} title={t.todaysSession} big={almost ? c.almost : c.minutesLeft(minutes)} action={t.continue}>
        <p className="mt-2 text-[16px]">{c.onceMore(onceMore)}</p>
      </Session>
    )

  const first = state === 'first'
  // With minutes, only until he chose to do all of it: then nothing waits for tomorrow, and new ones come as always.
  const catching = catchUp && (!minutesPerDay || catchUp.goal !== null)
  return (
    <Session
      counts={counts}
      title={first ? t.firstSession : t.todaysSession}
      big={c.aboutMinutes(minutes)}
      action={first ? t.letsGo : summary.studiedToday ? t.continue : t.start}
      below={doAll}
    >
      <Contents summary={summary} />
      {(first || catching) && <p className="mt-3 text-[15px] text-fg/75">{first ? t.firstBody : minutesPerDay ? fullDay(minutesPerDay) : t.catchUp}</p>}
    </Session>
  )
}

function Session({ counts, title, big, action, children, below }: { counts: QueueCounts; title: string; big: string; action: string; children: ReactNode; below?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <section
      aria-labelledby="start-title"
      className="rounded-card bg-accent-soft px-5 pb-5 pt-5"
      // The queue by cards, for tests.
      data-new={counts.new}
      data-learning={counts.learning}
      data-due={counts.review}
      data-practice={counts.practice}
    >
      <h2 id="start-title" className="text-[13px] font-semibold uppercase tracking-wider text-accent">
        {title}
      </h2>
      <p className="mt-1.5 text-[30px] font-bold leading-tight tracking-tight text-balance">{big}</p>
      {children}
      <Button size="lg" block className="mt-5" icon={<Play size={20} fill="currentColor" />} onClick={() => navigate('/study')}>
        {action}
      </Button>
      {below}
    </section>
  )
}
