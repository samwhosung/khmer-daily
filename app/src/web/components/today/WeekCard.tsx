import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'
import { useProgress } from '../../lib/knowledge'
import type { TodaySummary } from '../../lib/scheduler'
import { Card } from '../ui/Card'
import { formatDate } from '../ui/format'

const BAR_MAX = 44

/** From this many days in a row a run is worth showing. Before that: his phrases, and a longer run he had. */
const RUN_MIN = 3

/**
 * The streak and his phrases ("24 phrases started", "9 known well", as in Phrases and Stats) on the left, the
 * minutes of the last 7 days as a mini column chart on the right. No zeros and no one-day runs: with nothing to
 * show yet, there's no card.
 */
export function WeekCard({ summary }: { summary: TodaySummary }) {
  const t = useT('today').week
  const c = useT('counts')
  const progress = useProgress()
  const { streak, week } = summary
  const running = streak.current >= RUN_MIN
  const hadRun = streak.longest >= RUN_MIN
  if (!progress || (!progress.started && !hadRun)) return null
  const max = Math.max(1, ...week.map((d) => d.minutes))
  const total = week.reduce((s, d) => s + d.minutes, 0)
  const known = [progress.started > 0 && c.started(progress.started), progress.known > 0 && c.knownWell(progress.known)].filter((x) => x !== false)

  return (
    // The days go below where there's no room beside them (small phones, big text).
    <Card className="mt-3 flex flex-wrap items-end gap-4 px-4 py-4">
      <div className="flex-[1_1_5rem] self-center">
        {running ? (
          <>
            <div className="flex items-baseline gap-1.5">
              <span aria-hidden className="text-[26px] leading-none">
                🔥
              </span>
              <span className="text-[32px] font-bold leading-none tracking-tight">{streak.current}</span>
              <span className="text-[14px] text-muted">{t.streak(streak.current)}</span>
            </div>
            {streak.dayOff && <div className="mt-1 text-[13px] text-balance text-muted">{t.dayOff}</div>}
            {/* One under the other: beside the days there's never room for both on a line. */}
            {known.map((k, i) => (
              <div key={k} className={cn('text-[14px] text-muted', !i && 'mt-1')}>
                {k}
              </div>
            ))}
          </>
        ) : (
          <>
            {known.map((k, i) => (
              <div key={k} className={i ? 'text-[14px] text-muted' : 'text-[17px] font-semibold leading-snug text-balance'}>
                {k}
              </div>
            ))}
            {hadRun && <div className="mt-0.5 text-[14px] text-muted">{t.best(streak.longest)}</div>}
          </>
        )}
      </div>

      {total > 0 && (
        <figure className="max-w-full shrink-0" aria-label={c.week(total)}>
          <figcaption className="mb-2 text-right text-[12px] text-muted">
            <span className="font-semibold text-fg">{c.minutes(total)}</span> {c.thisWeek}
          </figcaption>
          <div className="flex items-end gap-1 border-b border-line" style={{ height: BAR_MAX }}>
            {week.map((d) => (
              <div
                key={d.day}
                className="flex w-5 min-w-0 justify-center"
                title={t.day(formatDate(new Date(d.day), { weekday: 'long' }), d.minutes)}
              >
                {d.minutes > 0 && (
                  <div className="w-full max-w-3.5 rounded-t-[4px] bg-accent" style={{ height: Math.max(4, Math.round((d.minutes / max) * BAR_MAX)) }} />
                )}
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex gap-1" aria-hidden>
            {week.map((d, i) => (
              <span key={d.day} className={cn('w-5 min-w-0 text-center text-[11px]', i === week.length - 1 ? 'font-bold text-fg' : 'text-muted')}>
                {formatDate(new Date(d.day), { weekday: 'narrow' })}
              </span>
            ))}
          </div>
        </figure>
      )}
    </Card>
  )
}
