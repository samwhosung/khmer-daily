import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Mic } from 'lucide-react'
import { SOUNDS_ON } from '../../lib/app'
import { useT, type Strings } from '../../lib/i18n'
import { markOffered, offeredBefore } from '../../lib/offered'
import { dayStart, useStudyData } from '../../lib/scheduler'
import { total, type Work } from '../../lib/work'
import { HearRow, OnceMore } from '../HearRow'
import { useTapGuard } from '../ui/ActionBar'
import { Button } from '../ui/Button'
import { EndLayout, EndTitle } from '../ui/EndScreen'
import { DotLine, useWorkWords } from '../WorkLine'
import { endPhrase, missedToday, sayToday, type EndPhrase } from './endPicks'

const duration = (ms: number, t: Strings<'study'>['end'], c: Strings<'common'>['time']) => {
  const min = Math.round(ms / 60_000)
  return min < 1 ? t.seconds(Math.max(1, Math.round(ms / 1000))) : c.minutes(min)
}

/** One phrase he knows well, to use on a real person: the same one all day (`day`: when it began), with a second and third on offer. */
function SayToday({ picks, day }: { picks: EndPhrase[]; day: number }) {
  const t = useT('study').end
  const { nobody } = useT('rest')
  const [at, setAt] = useState(0)
  const phrase = picks[at % picks.length]
  const first = picks[0].noteId
  useEffect(() => {
    if (first) markOffered(day, first)
  }, [day, first])
  return (
    <section aria-labelledby="say-today" className="mt-5 w-full rounded-card border border-line bg-surface p-2 short:mt-3 short:p-1">
      <div className="flex min-h-11 items-center justify-between gap-2 pl-3">
        <h2 id="say-today" className="text-left text-[15px] font-semibold">
          {t.sayToday}
        </h2>
        {picks.length > 1 && (
          <button type="button" onClick={() => setAt(at + 1)} className="min-h-11 shrink-0 rounded-full px-3 text-[14px] font-medium text-muted hover:text-fg">
            {t.another}
          </button>
        )}
      </div>
      <HearRow key={phrase.r} phrase={phrase} big />
      {/* In place of the session, so that Back from there is Today and not another session. */}
      {SOUNDS_ON && phrase.noteId && (
        <Link to={`/phrases/${phrase.noteId}#say`} replace className="flex min-h-11 items-center gap-2 px-3 text-left text-[14px] text-muted hover:text-fg">
          <Mic size={16} aria-hidden className="shrink-0" />
          {nobody}
        </Link>
      )}
    </section>
  )
}

/**
 * After the last card: what he did, in the words Today promised it in, what slipped once more, something to say to
 * someone, and Done. A phrase that comes back in a few minutes has a quiet line and a button of its own: he can stop here.
 */
export function SessionSummary({
  work,
  ms,
  earlier = false,
  waiting = 0,
  onCheckNow,
  onDone,
  onKeepGoing,
  extraNew = 0,
  extraPractice = 0,
  onPractice,
}: {
  /** Of the whole day. */
  work: Work
  /** Time spent answering today, and on this session's first looks. */
  ms: number
  /** Part of it was before this session. */
  earlier?: boolean
  /** Phrases answered a moment ago that come back in a few minutes. */
  waiting?: number
  /** Check those now instead. */
  onCheckNow: () => void
  onDone: () => void
  onKeepGoing: () => void
  /** How many new cards a "learn more" session would bring (0 = none left). */
  extraNew?: number
  /** How many practice cards a "practice more" session would bring (0 = none ready). */
  extraPractice?: number
  onPractice?: () => void
}) {
  const t = useT('study').end
  const c = useT('common')
  const n = useT('counts')
  const data = useStudyData()
  const missed = useMemo(() => (data ? missedToday(data.deck, data.states, data.settings, data.now) : []), [data])
  const day = data ? dayStart(data.now, data.settings) : 0
  const say = useMemo(
    () => (data ? sayToday(data.deck, data.states, data.settings, data.now, offeredBefore(day)).flatMap((n) => endPhrase(n, 'say') ?? []) : []),
    [data, day],
  )
  // "Got it" was tapped right here: its second tap mustn't start another session.
  const tap = useTapGuard(waiting > 0 ? 'waiting' : 'end')
  const did = (
    <p className="mt-1.5 text-[15px] short:mt-0.5 short:leading-[1.4] text-muted tabular-nums text-balance">
      {earlier && `${t.today}: `}
      <DotLine parts={[...useWorkWords(work, 'done').map((w) => w.words), duration(ms, t, c.time)]} />
    </p>
  )
  return (
    <EndLayout
      actions={
        <>
          <Button size="lg" block {...tap(onDone)}>
            {c.done}
          </Button>
          {waiting > 0 ? (
            // More on top is offered once these are through.
            <p className="flex min-h-11 flex-wrap items-center justify-center text-center text-[15px] text-muted">
              {n.comeBack(waiting)}
              <Button variant="ghost" {...tap(onCheckNow)}>
                {n.checkNow(waiting)}
              </Button>
            </p>
          ) : (
            <>
              {extraPractice > 0 && onPractice && (
                <Button variant="secondary" block {...tap(onPractice)}>
                  {t.practiceMore(extraPractice)}
                </Button>
              )}
              {extraNew > 0 && (
                <Button variant="ghost" block {...tap(onKeepGoing)}>
                  {t.learnMore(extraNew)}
                </Button>
              )}
            </>
          )}
        </>
      }
    >
      <EndTitle>{t.complete}</EndTitle>
      {did}
      <OnceMore phrases={missed} tight={say.length > 0 && 'short:hidden'} className="mt-6 short:mt-3" />
      {say.length > 0 && <SayToday picks={say} day={day} />}
    </EndLayout>
  )
}

/** Nothing to study (right at the start): tomorrow's forecast and an extra-practice option. */
export function AllDone({
  mode,
  forecast,
  extraNew,
  onExtra,
  onDone,
  extraPractice = 0,
  onPractice,
}: {
  mode: 'normal' | 'extra' | 'practice'
  /** What's in tomorrow's session. */
  forecast: Work
  /** How many new cards an extra session would bring (0 = deck exhausted). */
  extraNew: number
  onExtra: () => void
  onDone: () => void
  /** How many practice cards a "practice more" session would bring (0 = none ready). */
  extraPractice?: number
  onPractice?: () => void
}) {
  const t = useT('study')
  const tomorrow = useWorkWords(forecast, 'left').map((w) => w.words)
  const tap = useTapGuard('end')
  return (
    <EndLayout
      actions={
        extraNew > 0 || (extraPractice > 0 && onPractice) ? (
          <>
            {extraNew > 0 && (
              <Button size="lg" block {...tap(onExtra)}>
                {t.end.learnMore(extraNew)}
              </Button>
            )}
            {extraPractice > 0 && onPractice && (
              <Button size="lg" variant={extraNew > 0 ? 'secondary' : 'primary'} block {...tap(onPractice)}>
                {t.end.practiceMore(extraPractice)}
              </Button>
            )}
            <Button variant="ghost" block {...tap(onDone)}>
              {t.backToToday}
            </Button>
          </>
        ) : (
          <Button size="lg" block {...tap(onDone)}>
            {t.backToToday}
          </Button>
        )
      }
    >
      <EndTitle>{mode === 'extra' ? t.end.noNewLeft : t.end.allDone}</EndTitle>
      {total(forecast) > 0 && (
        <p className="mt-1.5 text-[15px] text-muted tabular-nums text-balance">
          {t.end.tomorrow}: <DotLine parts={tomorrow} />
        </p>
      )}
      <p className="mt-6 max-w-xs text-[16px] leading-relaxed text-balance">{mode === 'extra' && extraNew === 0 ? t.end.metEvery : t.end.comeBack}</p>
    </EndLayout>
  )
}
