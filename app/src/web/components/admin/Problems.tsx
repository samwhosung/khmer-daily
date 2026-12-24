import type { AdminOverview, AdminProblem } from '@shared/api'
import { shortDate } from '../ui/format'
import { APP_NAMES, Note, Panel, type View } from './bits'

const KINDS: Record<AdminProblem['kind'], string> = {
  crash: 'Something broke',
  code: 'A screen didn’t load',
  deck: 'The phrases didn’t load',
  sound: 'A sound didn’t play',
  save: 'An answer or setting wasn’t saved (is the phone full?)',
  storage: 'The browser wouldn’t keep anything',
  full: 'The phone is full',
  sync: 'Sync failed',
  server: 'Error on the server',
}

const list = (rows: [string, number][]) => rows.map(([name, n]) => `${name}${rows.length > 1 ? ` (${n})` : ''}`).join(' · ')

export function Problems({ data, view }: { data: AdminOverview; view: View }) {
  const rows = data.problems.filter((p) => view === 'both' || p.courses.includes(view))
  return (
    <Panel title="Problems (7 days)" id="problems">
      {!rows.length ? (
        <p className="text-[14px] text-muted">None. Nothing broke that a phone could tell.</p>
      ) : (
        <ul className="-my-3 divide-y divide-line">
          {rows.map((p) => (
            <li key={`${p.kind} ${p.message}`} className="flex items-start gap-3 py-3 text-[14px]">
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{KINDS[p.kind] ?? p.kind}</div>
                <p className="break-words font-mono text-[12px] leading-snug">{p.message}</p>
                <p className="mt-1 text-[12px] text-muted">
                  {[
                    list(p.phones),
                    p.builds.length > 0 && `app ${list(p.builds)}`,
                    view === 'both' && p.courses.map((c) => APP_NAMES[c]).join(', '),
                    `last ${shortDate(Date.parse(`${p.lastDay}T12:00:00Z`))}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <span className="shrink-0 font-semibold tabular-nums">{p.count.toLocaleString()}×</span>
            </li>
          ))}
        </ul>
      )}
      <Note>A phone sends each problem once a day, without a name or id.</Note>
    </Panel>
  )
}
