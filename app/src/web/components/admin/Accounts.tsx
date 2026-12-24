import type { AdminOverview } from '@shared/api'
import { plural } from '../ui/format'
import { Note, Panel } from './bits'
import { DayBars, dayRange } from './DayBars'

const day = (at: number) => new Date(at).toISOString().slice(0, 10)

export function Accounts({ data }: { data: AdminOverview }) {
  const { accounts } = data
  const days = dayRange(day(data.generatedAt - 29 * 86_400_000), day(data.generatedAt))
  const byDay = new Map(data.accountDays.map((d) => [d.day, d.users]))
  return (
    <Panel title="Accounts (30 days)">
      <DayBars
        days={days}
        values={days.map((d) => byDay.get(d) ?? 0)}
        unit={(n) => plural(n, 'account')}
        label="Accounts studying per day"
        total={`${plural(accounts.active30, 'account')} in 30 days`}
        empty="No account has studied in the last 30 days."
      />
      <Note>
        {accounts.total.toLocaleString()} of {accounts.maxUsers.toLocaleString()} accounts · {accounts.newLast30.toLocaleString()} new in 30 days
        {accounts.refused7 > 0 && ` · ${accounts.refused7.toLocaleString()} turned away this week`} · active today {accounts.active1.toLocaleString()}, 7 days {accounts.active7.toLocaleString()}.
        Exact, but only people who turned on sync, both apps.
      </Note>
    </Panel>
  )
}
