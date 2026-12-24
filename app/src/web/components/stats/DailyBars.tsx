import { useState } from 'react'
import type { Stats } from '../../lib/scheduler'
import { cn } from '../../lib/cn'
import { useT, type Strings } from '../../lib/i18n'
import { formatDate } from '../ui/format'

type Day = Stats['byDay'][number]
export type Measure = 'phrases' | 'minutes'

const HEIGHT = 120

/** A round axis maximum: 1, 2 or 5 × 10ⁿ at or above `v`. */
function niceMax(v: number) {
  const p = 10 ** Math.floor(Math.log10(Math.max(1, v)))
  return [1, 2, 5, 10].map((m) => m * p).find((n) => n >= v)!
}

const unit = (t: Strings<'stats'>['bars'], m: Measure, n: number) => (m === 'phrases' ? t.phrases(n) : t.minutes(n))

/** Phrases practiced (or minutes) per day as columns, one hue; tap a day to read it. */
export function DailyBars({ days, measure }: { days: Day[]; measure: Measure }) {
  const t = useT('stats').bars
  const [picked, setPicked] = useState<number | null>(null)
  const values = days.map((d) => d[measure])
  const top = niceMax(Math.max(...values))
  const active = values.filter((v) => v > 0)
  const avg = active.length ? Math.round(active.reduce((a, b) => a + b, 0) / active.length) : 0
  const p = picked === null ? null : days[picked]

  return (
    <div>
      <p className="min-h-5 text-[14px] text-muted" aria-live="polite">
        {p ? (
          <>
            <span className="font-semibold text-fg">{unit(t, measure, p[measure])}</span> {t.on}{' '}
            {formatDate(new Date(p.day), { weekday: 'short', day: 'numeric', month: 'short' })}
          </>
        ) : (
          <>
            <span className="font-semibold text-fg">{unit(t, measure, avg)}</span> {t.perDay}
          </>
        )}
      </p>

      <div className="relative mt-6" style={{ height: HEIGHT }}>
        {/* Half of an odd day is no number of answers. */}
        {[1, 0.5].filter((f) => Number.isInteger(top * f)).map((f) => (
          <div key={f} className="absolute inset-x-0 border-t border-line" style={{ bottom: HEIGHT * f }} aria-hidden>
            <span className="absolute right-0 -top-4 text-[11px] tabular-nums text-muted">{top * f}</span>
          </div>
        ))}
        {/* The numbers have the right edge to themselves. */}
        <div
          role="img"
          aria-label={t.label(measure, days.length, unit(t, measure, avg))}
          className="absolute inset-y-0 left-0 right-7 flex items-end gap-[2px] border-b border-line"
          onPointerLeave={() => setPicked(null)}
        >
          {days.map((d, i) => (
            <div
              key={d.day}
              className="flex h-full flex-1 items-end justify-center"
              onPointerEnter={() => setPicked(i)}
              onClick={() => setPicked(i)}
            >
              {values[i] > 0 && (
                <div
                  className={cn('w-full max-w-6 rounded-t-[3px] transition-opacity', picked !== null && picked !== i ? 'bg-accent opacity-40' : 'bg-accent')}
                  style={{ height: Math.max(3, (values[i] / top) * HEIGHT) }}
                />
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-1.5 flex justify-between pr-7 text-[11px] text-muted" aria-hidden>
        <span>{formatDate(new Date(days[0].day), { day: 'numeric', month: 'short' })}</span>
        <span>{t.today}</span>
      </div>
    </div>
  )
}
