import { useState } from 'react'
import type { Stats } from '../../lib/scheduler'
import { cn } from '../../lib/cn'
import { useT, type Strings } from '../../lib/i18n'
import { formatDate } from '../ui/format'

export const HEATMAP_WEEKS = 18

// Sequential, one hue: surface for none, then the accent at four strengths.
const levels = ['bg-surface-2', 'bg-accent/25', 'bg-accent/50', 'bg-accent/75', 'bg-accent']

type Day = Stats['byDay'][number]

/** His usual day, the median of those he practiced on. It gets the third of the four strengths and a longer one the fourth, so one huge day doesn't pale all the others. */
export function usualPhrases(days: Pick<Day, 'phrases'>[]): number {
  const n = days.flatMap((d) => (d.phrases > 0 ? [d.phrases] : [])).sort((a, b) => a - b)
  return n[n.length >> 1] ?? 1
}

const dayLabel = (t: Strings<'stats'>['heatmap'], d: Day) =>
  t.day(formatDate(new Date(d.day), { weekday: 'short', day: 'numeric', month: 'short' }), d.phrases, d.minutes)

/**
 * Study calendar for the last ~4 months: one column per week (Monday on top),
 * today in the last column. Tap a day to read it.
 */
export function Heatmap({ days }: { days: Day[] }) {
  const t = useT('stats').heatmap
  const [picked, setPicked] = useState<Day | null>(null)
  const today = days[days.length - 1]
  const todayRow = (new Date(today.day).getDay() + 6) % 7
  const usual = usualPhrases(days)
  const studied = days.filter((d) => d.phrases > 0).length

  // Column-major cells; offset = days before today (negative = later this week).
  const cells = Array.from({ length: HEATMAP_WEEKS * 7 }, (_, i) => {
    const offset = (HEATMAP_WEEKS - 1) * 7 + todayRow - i
    return offset < 0 ? null : (days[days.length - 1 - offset] ?? null)
  })
  // Label the week where each month starts (the first column only if no label follows closely).
  const months = Array.from({ length: HEATMAP_WEEKS }, (_, col) => {
    const first = cells[col * 7]
    const prev = col > 0 ? cells[(col - 1) * 7] : null
    if (!first || (prev && new Date(prev.day).getMonth() === new Date(first.day).getMonth())) return ''
    return formatDate(new Date(first.day), { month: 'short' })
  })
  if (months[1] || months[2]) months[0] = ''

  return (
    <div>
      <p className="mb-3 min-h-5 text-[14px] text-muted" aria-live="polite">
        {picked ? dayLabel(t, picked) : t.summary(studied, HEATMAP_WEEKS)}
      </p>
      <div className="flex gap-1.5">
        {/* On a small phone with large text the squares need the room, and the names would touch. */}
        <div className="grid shrink-0 grid-rows-[20px_repeat(7,1fr)] khmer:grid-rows-[25px_repeat(7,1fr)] max-[259px]:hidden gap-[3px] text-[10px] leading-none text-muted" aria-hidden>
          <span />
          {t.weekdays.map((l, i) => (
            // No height of its own: Khmer letters are taller than a square, and the names slid off their rows.
            <span key={i} className="flex h-0 items-center self-center">
              {l}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          {/* minmax: a month's name is wider than a week, and must not push the others along. With very big phone text the last one would reach past the screen, and widen the page. */}
          <div className="grid gap-[3px] text-[10px] leading-none text-muted max-[239px]:overflow-x-clip" style={{ gridTemplateColumns: `repeat(${HEATMAP_WEEKS}, minmax(0, 1fr))` }} aria-hidden>
            {months.map((m, i) => (
              <span key={i} className="h-[20px] whitespace-nowrap leading-[16px] khmer:h-[25px]">
                {m}
              </span>
            ))}
          </div>
          <div
            role="img"
            aria-label={t.label(studied, HEATMAP_WEEKS)}
            className="mt-[3px] grid grid-flow-col grid-rows-7 gap-[3px]"
            style={{ gridTemplateColumns: `repeat(${HEATMAP_WEEKS}, 1fr)` }}
            onPointerLeave={() => setPicked(null)}
          >
            {cells.map((d, i) =>
              d ? (
                <div
                  key={i}
                  title={dayLabel(t, d)}
                  onPointerEnter={() => setPicked(d)}
                  onClick={() => setPicked(d)}
                  className={cn(
                    'aspect-square rounded-[3px]',
                    levels[d.phrases === 0 ? 0 : Math.min(4, Math.ceil((d.phrases / usual) * 3))],
                    d === today && 'outline-[1.5px] outline-fg outline-solid -outline-offset-[1.5px]',
                    d === picked && 'outline-2 outline-fg outline-solid',
                  )}
                />
              ) : (
                <div key={i} />
              ),
            )}
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-end gap-[3px] text-[11px] text-muted" aria-hidden>
        <span className="mr-1">{t.less}</span>
        {levels.map((l) => (
          <span key={l} className={cn('size-3 rounded-[3px]', l)} />
        ))}
        <span className="ml-1">{t.more}</span>
      </div>
    </div>
  )
}
