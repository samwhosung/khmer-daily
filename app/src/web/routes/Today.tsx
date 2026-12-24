import type { Me } from '@shared/api'
import { useMe } from '../lib/auth'
import { firstRunOpen } from '../lib/intro'
import { useTodaysSounds } from '../lib/nextSounds'
import { useToday, type TodaySummary } from '../lib/scheduler'
import { useStore } from '../lib/store'
import { FirstSteps } from '../components/today/FirstSteps'
import { FirstRun } from '../components/intro/FirstRun'
import { LeaveLine } from '../components/leave/LeaveLine'
import { LevelLine } from '../components/level/LevelLine'
import { Greeting, type DayState } from '../components/today/Greeting'
import { MinutesCard } from '../components/today/MinutesCard'
import { NextSet } from '../components/today/NextSet'
import { OneTip, useOneTip } from '../components/today/OneTip'
import { PlayStrip } from '../components/today/PlayStrip'
import { StartCard } from '../components/today/StartCard'
import { WeekCard } from '../components/today/WeekCard'
import { useScrollToTop } from '../components/ui/useScrollToTop'
import { DeckError } from '../components/DeckError'
import { Unsaved } from '../components/trust/Unsaved'

function dayState(s: TodaySummary): DayState {
  const { counts } = s
  if (counts.new + counts.learning + counts.review + counts.practice === 0) return s.studiedToday ? 'done' : 'clear'
  return s.totalSeen === 0 ? 'first' : 'todo'
}

export default function Today() {
  useScrollToTop()
  const { me } = useMe()
  const { summary } = useToday()
  useTodaysSounds()

  return (
    <>
      {/* Not waiting for the phrases: a new person can say how much he knows while they're on their way. */}
      <FirstRun />
      {summary ? (
        <Loaded summary={summary} me={me} />
      ) : (
        <DeckError>
          <div aria-busy className="animate-pulse pt-4">
            <div className="h-4 w-40 rounded-full bg-surface-2" />
            <div className="mt-4 h-8 w-56 rounded-full bg-surface-2" />
            <div className="mt-8 h-56 rounded-card bg-surface-2" />
            <div className="mt-3 h-24 rounded-card bg-surface-2" />
          </div>
        </DeckError>
      )}
    </>
  )
}

/** The day his first lesson got done. Asking for more minutes afterwards brings new phrases, and must not take away what stands on Today since. */
let lessonDone = 0

function Loaded({ summary, me }: { summary: TodaySummary; me: Me | null }) {
  const state = dayState(summary)
  const tip = useOneTip()
  // Not before his first lesson is behind him: until then, one thing at a time. Cards that come back in a few minutes don't hold it up.
  const today = summary.week[summary.week.length - 1].day
  const later = summary.studiedBefore || (summary.studiedToday && (!summary.counts.new || lessonDone === today))
  if (later) lessonDone = today
  // The way out of Facebook's browser: until then one quiet line, so that the button to start is the one in sight. (With an
  // account he needs his code over there: that's the card.)
  const leaveLine = tip === 'leave' && !later && !me
  const inFirstRun = useStore(firstRunOpen)
  const tipCard = tip && !leaveLine && <OneTip tip={tip} hasProgress={summary.totalSeen > 0} signedIn={!!me} />
  return (
    <div className="animate-rise">
      <Unsaved today className="mt-3" />
      <Greeting name={me?.name} state={state} waiting={summary.waiting} />
      <StartCard summary={summary} state={state} />
      {leaveLine && (
        <div className="mt-1 flex justify-center text-[14px] text-muted">
          {/* The first run lies over this and has the same line: what he tapped there counts here (the key makes it look again). */}
          <LeaveLine key={`${inFirstRun}`} />
        </div>
      )}
      {/* What this version changed for him, before anything it suggests. */}
      {tip === 'topics' && tipCard}
      {later && <NextSet />}
      <MinutesCard />
      <LevelLine />
      {tip !== 'topics' && tipCard}
      {later && <PlayStrip />}
      {summary.studiedBefore ? <WeekCard summary={summary} /> : <FirstSteps />}
    </div>
  )
}
