// Who came, and who stayed: people by the week they started (lib/marks.ts), and by how much a day
// they had chosen at their first answer.
import { type AdminOverview, type FirstsWeek, type Mark, type Pace } from '@shared/api'
import { COURSES, type Course } from '@shared/content'
import { cn } from '../../lib/cn'
import { duration } from '../ui/format'
import { APP_NAMES, Note, Panel, pct, type View } from './bits'

const DAY = 86_400_000
/** Days from a week's Monday until its first people, and until all of them, have had the chance. */
const CHANCE: Partial<Record<Mark, [first: number, all: number]>> = { back: [1, 8], week: [7, 14], month: [30, 37] }

const COLUMNS: { mark: Mark; label: string }[] = [
  { mark: 'answer', label: 'First answer' },
  { mark: 'back', label: 'Came back' },
  { mark: 'week', label: 'Week later' },
  { mark: 'month', label: 'Month later' },
]

const weekLabel = (monday: string) => new Date(`${monday}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
const head = 'pb-2 align-bottom text-[12px] font-medium leading-tight text-muted'
const th = `${head} pl-1.5 text-right`
const thLeft = `${head} text-left`
const td = 'pl-1.5 text-right align-top tabular-nums'

export const shownCourses = (view: View): readonly Course[] => (view === 'both' ? COURSES : [view])

function Week({ w, now }: { w: FirstsWeek; now: number }) {
  const opened = w.marks.opened ?? 0
  const age = (now - Date.parse(`${w.week}T00:00:00`)) / DAY
  const more = [
    w.marks.deck !== undefined && `phrases arrived ${pct(w.marks.deck, opened)}`,
    w.marks.skipped && `left the first run ${pct(w.marks.skipped, opened)}`,
    w.marks.installed && `on the Home Screen ${pct(w.marks.installed, opened)}`,
    w.marks.account && `account ${pct(w.marks.account, opened)}`,
  ].filter(Boolean)
  return (
    <tbody className="border-t border-line">
      <tr className="text-[15px]">
        <th scope="row" className="whitespace-nowrap pt-2.5 text-left align-top font-medium">
          {weekLabel(w.week)}
        </th>
        <td className={cn(td, 'pt-2.5 font-semibold')}>{opened.toLocaleString()}</td>
        {COLUMNS.map(({ mark }) => {
          const [first, all] = CHANCE[mark] ?? [0, 7]
          return (
            // Lighter while some who started that week haven't had the chance yet: it can still grow.
            <td key={mark} className={cn(td, 'pt-2.5', age < all && 'text-muted')} title={`${(w.marks[mark] ?? 0).toLocaleString()} of ${opened.toLocaleString()}`}>
              {age < first ? '–' : pct(w.marks[mark] ?? 0, opened)}
            </td>
          )
        })}
      </tr>
      <tr>
        <td colSpan={COLUMNS.length + 2} className="pb-2.5 pt-0.5 text-[13px] text-muted">
          {more.join(' · ')}
        </td>
      </tr>
    </tbody>
  )
}

export function Firsts({ data, view }: { data: AdminOverview; view: View }) {
  return (
    <Panel title="Who came, who stayed">
      <div className="space-y-6">
        {shownCourses(view).map((c) => (
          <div key={c}>
            {view === 'both' && <h3 className="mb-2 text-[14px] font-semibold">{APP_NAMES[c]}</h3>}
            {data.firsts[c].length ? (
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th scope="col" className={thLeft}>
                      Week of
                    </th>
                    <th scope="col" className={th}>
                      Opened
                    </th>
                    {COLUMNS.map(({ mark, label }) => (
                      <th key={mark} scope="col" className={th}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                {data.firsts[c].map((w) => (
                  <Week key={w.week} w={w} now={data.generatedAt} />
                ))}
              </table>
            ) : (
              <p className="text-[14px] text-muted">Nobody new yet, or fewer than 5 in a week.</p>
            )}
          </div>
        ))}
      </div>
      <Note>
        By the week people first opened the app, each counted once when it happens. Gray numbers can still grow. An open is a browser: someone who moves from Facebook’s browser to Safari or the
        Home Screen counts twice.
      </Note>
    </Panel>
  )
}

const PACE_LABEL: Record<Pace, string> = {
  '0': 'None',
  '1-5': '1 to 5 (5 min)',
  '6-10': '6 to 10 (10 min)',
  '11-15': '11 to 15 (20 min)',
  '16+': '16+ (30 min)',
}

/** How much a day keeps people: the most new cards a day each choice of minutes brings (lib/minutes.ts). */
export function Paces({ data, view }: { data: AdminOverview; view: View }) {
  const courses = shownCourses(view).filter((c) => data.paceFirsts[c].length)
  const share = ({ n, of }: { n: number; of: number }) => pct(n, of)
  return (
    <Panel title="How much a day, and who stays">
      {courses.length ? (
        <div className="space-y-6">
          {courses.map((c) => (
            <div key={c}>
              {view === 'both' && <h3 className="mb-2 text-[14px] font-semibold">{APP_NAMES[c]}</h3>}
              <table className="w-full border-collapse text-[15px]">
                <thead>
                  <tr>
                    {['Started at', 'People', 'Came back', 'Week later', 'Month later', 'Time a\u00a0day'].map((label, i) => (
                      <th key={label} scope="col" className={i ? th : thLeft}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.paceFirsts[c].map((p) => {
                    const days = data.breakdown.paces[`${c}:${p.pace}`] ?? 0
                    return (
                      <tr key={p.pace} className="border-t border-line [&>*]:py-2.5">
                        <th scope="row" className="whitespace-nowrap text-left font-medium">
                          {PACE_LABEL[p.pace]}
                        </th>
                        <td className={cn(td, 'font-semibold')}>{p.answered.toLocaleString()}</td>
                        <td className={td}>{share(p.back)}</td>
                        <td className={td}>{share(p.week)}</td>
                        <td className={td}>{share(p.month)}</td>
                        <td className={cn(td, 'whitespace-nowrap')}>{days ? duration((data.breakdown.paceMinutes[`${c}:${p.pace}`] ?? 0) / days) : '–'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[14px] text-muted">Nothing to compare yet.</p>
      )}
      <Note>
        Of people with a first answer, by the pace they had then. Only weeks old enough to tell count. Time is of those at that pace now, on days they practiced, last 7 days. New people start
        at 10 min and can change it after their first answer, so nearly all are counted there.
      </Note>
    </Panel>
  )
}
