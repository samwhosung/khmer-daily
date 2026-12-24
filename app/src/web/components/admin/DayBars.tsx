import { useState } from 'react'
import { cn } from '../../lib/cn'

const HEIGHT = 120

/** A round axis maximum: 1, 2 or 5 × 10ⁿ at or above `v`. */
function niceMax(v: number) {
  const p = 10 ** Math.floor(Math.log10(Math.max(1, v)))
  return [1, 2, 5, 10].map((m) => m * p).find((n) => n >= v)!
}

const dayLabel = (day: string, opts: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, opts)

/** Every day from `first` to `last` (YYYY-MM-DD), so gaps show as empty columns. */
export function dayRange(first: string, last: string): string[] {
  const out: string[] = []
  const d = new Date(`${first}T12:00:00Z`)
  const end = new Date(`${last}T12:00:00Z`)
  while (d <= end) {
    out.push(d.toISOString().slice(0, 10))
    d.setUTCDate(d.getUTCDate() + 1)
  }
  return out
}

/**
 * One value per day as columns, one hue; hover or tap a day to read it. `total` replaces the
 * sum for counts of people or devices, where adding up the days counts the same one again
 * (null leaves it out). With nothing to show, `empty` stands in for the chart.
 */
export function DayBars({
  days,
  values,
  unit,
  label,
  total: overall,
  empty,
  unfinished = 0,
}: {
  days: string[]
  values: number[]
  unit: (n: number) => string
  label: string
  total?: string | null
  empty: string
  /** The newest this many days still grow: drawn lighter, and left out of the average. */
  unfinished?: number
}) {
  const [picked, setPicked] = useState<number | null>(null)
  const top = niceMax(Math.max(0, ...values))
  const total = values.reduce((a, b) => a + b, 0)
  const active = values.slice(0, values.length - unfinished).filter((v) => v > 0)
  const avg = active.length ? Math.round(active.reduce((a, b) => a + b, 0) / active.length) : 0
  const summary = overall === undefined ? `${unit(total)} in all` : overall
  if (!total) return <p className="py-6 text-center text-[14px] text-muted">{empty}</p>
  return (
    <div>
      <p className="min-h-5 text-[14px] text-muted" aria-live="polite">
        {picked !== null ? (
          <>
            <span className="font-semibold text-fg">{unit(values[picked])}</span> on {dayLabel(days[picked], { weekday: 'short', day: 'numeric', month: 'short' })}
            {picked >= days.length - unfinished && ' so far'}
          </>
        ) : (
          <>
            <span className="font-semibold text-fg">{unit(avg)}</span> a day on active days{summary && ` · ${summary}`}
          </>
        )}
      </p>
      <div className="relative mt-6" style={{ height: HEIGHT }}>
        {/* Tick labels sit in a right-hand gutter, clear of the newest bars. Whole numbers only. */}
        {[1, 0.5]
          .filter((f) => Number.isInteger(top * f))
          .map((f) => (
            <div key={f} className="absolute inset-x-0 border-t border-line" style={{ bottom: HEIGHT * f }} aria-hidden>
              <span className="absolute right-0 top-0.5 text-[11px] tabular-nums text-muted">{(top * f).toLocaleString()}</span>
            </div>
          ))}
        <div
          role="img"
          aria-label={`${label}, ${unit(avg)} a day on average`}
          className="absolute inset-y-0 left-0 right-8 flex items-end gap-[2px] border-b border-line"
          onPointerLeave={() => setPicked(null)}
        >
          {days.map((d, i) => (
            <div key={d} className="flex h-full flex-1 items-end justify-center" onPointerEnter={() => setPicked(i)} onClick={() => setPicked(i)}>
              {values[i] > 0 && (
                <div
                  className={cn('w-full max-w-6 rounded-t-[3px] bg-accent transition-opacity', picked !== null && picked !== i ? 'opacity-25' : i >= days.length - unfinished && 'opacity-45')}
                  style={{ height: Math.max(3, (values[i] / top) * HEIGHT) }}
                />
              )}
            </div>
          ))}
        </div>
      </div>
      {days.length > 0 && (
        <div className="mr-8 mt-1.5 flex justify-between text-[11px] text-muted" aria-hidden>
          <span>{dayLabel(days[0], { day: 'numeric', month: 'short' })}</span>
          <span>{dayLabel(days.at(-1)!, { day: 'numeric', month: 'short' })}</span>
        </div>
      )}
    </div>
  )
}

/** Labelled horizontal bars for a small breakdown (one hue, sorted by size). `text` replaces the number. */
export function BarList({ rows, empty }: { rows: { label: string; value: number; text?: string }[]; empty: string }) {
  if (!rows.length) return <p className="text-[14px] text-muted">{empty}</p>
  const top = Math.max(...rows.map((r) => r.value))
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-[14px]">
          <span className="truncate">{r.label}</span>
          <span className="h-2.5 rounded-full bg-surface-2">
            <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(3, (100 * r.value) / top)}%` }} />
          </span>
          <span className="min-w-9 text-right tabular-nums text-muted">{r.text ?? r.value.toLocaleString()}</span>
        </li>
      ))}
    </ul>
  )
}
