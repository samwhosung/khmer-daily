import { useState } from 'react'
import type { AdminOverview, UsageDay } from '@shared/api'
import { isCourse, SAY_LEVEL } from '@shared/content'
import { levelOptions } from '../../lib/level'
import { duration, plural } from '../ui/format'
import { Segmented } from '../ui/Segmented'
import { APP_NAMES, Note, Panel, pct, type View } from './bits'
import { BarList, DayBars, dayRange } from './DayBars'
import { shownCourses } from './Firsts'

const DAY = 86_400_000
/** Today and yesterday: most phones haven't reported them yet. */
export const UNFINISHED = 2
const utcDay = (at: number) => new Date(at).toISOString().slice(0, 10)

export const usageOf = (data: AdminOverview, view: View): UsageDay[] => (view === 'both' ? data.usage : data.usageByApp[view])

/** The last 7 days that most phones have reported. */
export function fullWeek(data: AdminOverview, view: View) {
  const last = utcDay(data.generatedAt - UNFINISHED * DAY)
  const first = utcDay(data.generatedAt - (UNFINISHED + 6) * DAY)
  const days = usageOf(data, view).filter((u) => u.day >= first && u.day <= last)
  const sum = (k: 'devices' | 'repeats' | 'repeatPasses' | 'standalone') => days.reduce((n, u) => n + u[k], 0)
  return { devices: sum('devices'), perDay: Math.round(sum('devices') / 7), remembered: pct(sum('repeatPasses'), sum('repeats')), installed: pct(sum('standalone'), sum('devices')) }
}

/** What one person does on a day of studying, last 7 days: days still coming in don't change an average much. */
export function studyDayLine(data: AdminOverview, view: View): string | null {
  const first = utcDay(data.generatedAt - 6 * DAY)
  // Without answers: from before the numbers were kept per app, when only its phones were known.
  const days = usageOf(data, view).filter((u) => u.day >= first && u.reviews)
  const sum = (k: 'devices' | 'newCards' | 'minutes') => days.reduce((n, u) => n + u[k], 0)
  const people = sum('devices')
  if (!people) return null
  return `On a day someone studies: ${plural(Math.round(sum('newCards') / people), 'new phrase')}, ${plural(Math.round(sum('minutes') / people), 'minute')}.`
}

type Metric = 'devices' | 'reviews' | 'newCards' | 'minutes' | 'practiceAnswers'
const METRICS: { value: Metric; label: string; unit: (n: number) => string; daily?: true }[] = [
  // Devices can't be added up across days: a device has no id, so the same one counts each day.
  { value: 'devices', label: 'Phones', unit: (n) => plural(n, 'phone'), daily: true },
  { value: 'reviews', label: 'Answers', unit: (n) => `${n.toLocaleString()} answer${n === 1 ? '' : 's'}` },
  { value: 'newCards', label: 'New', unit: (n) => `${n.toLocaleString()} new` },
  { value: 'minutes', label: 'Time', unit: (n) => duration(n) },
  // Reply, scene and your-turn cards (decisions/0009), counted apart from Answers' new/repeats.
  { value: 'practiceAnswers', label: 'Practice', unit: (n) => `${n.toLocaleString()} practice answer${n === 1 ? '' : 's'}` },
]

export function Usage({ data, view }: { data: AdminOverview; view: View }) {
  const [metric, setMetric] = useState<Metric>('devices')
  const days = dayRange(utcDay(data.generatedAt - 59 * DAY), utcDay(data.generatedAt))
  const byDay = new Map(usageOf(data, view).map((u) => [u.day, u]))
  const m = METRICS.find((x) => x.value === metric)!
  const aDay = studyDayLine(data, view)
  return (
    <Panel title="Who practiced (60 days)">
      {aDay && (
        <p className="mb-4 text-[15px]">
          {aDay} <span className="text-muted">(last 7 days)</span>
        </p>
      )}
      {/* Five options are wider than a phone. */}
      <div className="mb-4 overflow-x-auto">
        <Segmented label="Measure" value={metric} onChange={setMetric} options={METRICS.map(({ value, label }) => ({ value, label }))} className="min-w-full" />
      </div>
      <DayBars
        days={days}
        values={days.map((d) => byDay.get(d)?.[metric] ?? 0)}
        unit={m.unit}
        label={`${m.label} per day`}
        total={m.daily ? null : undefined}
        unfinished={UNFINISHED}
        empty="Nobody yet. A phone reports a day the next time the app is opened on a later day."
      />
      <Note>
        A phone reports a finished day when the app is opened again, so recent days keep growing for about a week, and someone’s very last day never shows up here.
      </Note>
    </Panel>
  )
}

/** `level:<course>:<n>` keys arrive as "en:1"; the older bare "1" was Khmer Daily's. */
function levelLabel(k: string): string {
  const [course, level] = k.includes(':') ? k.split(':') : ['km', k]
  const l = isCourse(course) ? levelOptions(course).find((o) => String(o.level) === level) : undefined
  // English Daily's titles are in Khmer: the admin page keeps to English.
  return l && course === 'km' ? `${l.emoji} ${l.title}` : level === String(SAY_LEVEL) ? 'Understands, can’t say it' : level === '0' ? 'From the start' : `Level ${level}`
}

const of = (view: View) => (key: string) => view === 'both' || (key.includes(':') ? key.startsWith(`${view}:`) : view === 'km')

/** Where they started, and which app. */
export function Levels({ data, view }: { data: AdminOverview; view: View }) {
  const { levels, courses } = data.breakdown
  const people = shownCourses(view).reduce((n, c) => n + (courses[c] ?? 0), 0)
  const bySize = (a: { value: number }, b: { value: number }) => b.value - a.value
  return (
    <Panel title="Starting level (7 days)">
      <div className="space-y-6">
        {shownCourses(view).map((c) => (
          <div key={c}>
            {view === 'both' && <h3 className="mb-2 text-[14px] font-semibold">{APP_NAMES[c]}</h3>}
            <BarList
              rows={Object.entries(levels)
                .filter(([k]) => of(c)(k))
                .map(([k, value]) => ({ label: levelLabel(k), value, text: pct(value, courses[c] ?? 0) }))
                .sort(bySize)}
              empty="No reports yet."
            />
          </div>
        ))}
        {view === 'both' && (
          <div>
            <h3 className="mb-2 text-[14px] font-semibold">Which app</h3>
            <BarList rows={Object.entries(courses).map(([k, value]) => ({ label: APP_NAMES[k] ?? k, value, text: pct(value, people) })).sort(bySize)} empty="No reports yet." />
          </div>
        )}
      </div>
    </Panel>
  )
}
