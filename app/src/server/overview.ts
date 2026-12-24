// The numbers on /admin (routes/admin.ts), each read from its table and put in the shape the page shows.
import { MARK_WEEKS, MARKS, MIN_GROUP, PACES, type AdminOverview, type AdminProblem, type FirstsWeek, type Mark, type PaceFirsts, type UsageDay } from '../shared/api'
import { COURSES, type Course } from '../shared/content'
import { type Db, utcDay } from './db'
import { MIN_FREE_FOR_ACCOUNTS, MIN_FREE_FOR_ANSWERS } from './disk'

const DAY_MS = 86_400_000
/** Days of anonymous usage shown. */
const USAGE_DAYS = 60
const PROBLEM_DAYS = 7
const PROBLEM_LIMIT = 40
/**
 * A card needs this many answers (last 90 days) before its fail rate says something about the card
 * and not about one person's bad day. Until an app has HARDEST_ENOUGH such cards, a few will do.
 */
const HARDEST_MIN_ANSWERS = 30
const HARDEST_MIN_EARLY = 8
const HARDEST_ENOUGH = 10
const HARDEST_LIMIT = 20

const perCourse = <T>(make: (course: Course) => T): Record<Course, T> => ({ km: make('km'), en: make('en') })

// ---------------------------------------------------------------- daily totals

const FIELDS = {
  reviews: 'reviews',
  new: 'newCards',
  minutes: 'minutes',
  repeats: 'repeats',
  repeat_passes: 'repeatPasses',
  accounts: 'accounts',
  standalone: 'standalone',
  practice_answers: 'practiceAnswers',
  practice_passes: 'practicePasses',
  practice_new: 'practiceNew',
} as const satisfies Record<string, keyof UsageDay>

const emptyDay = (day: string): UsageDay => ({
  day,
  devices: 0,
  reviews: 0,
  newCards: 0,
  minutes: 0,
  repeats: 0,
  repeatPasses: 0,
  accounts: 0,
  standalone: 0,
  practiceAnswers: 0,
  practicePasses: 0,
  practiceNew: 0,
})

const BREAKDOWNS = { level: 'levels', course: 'courses', app: 'apps', pace: 'paces', pace_minutes: 'paceMinutes' } as const

export function usageNumbers(db: Db, now: number): Pick<AdminOverview, 'usage' | 'usageByApp' | 'breakdown'> {
  const rows = db
    .prepare('SELECT day, metric, value FROM usage_days WHERE day >= ? ORDER BY day')
    .all(utcDay(now - (USAGE_DAYS - 1) * DAY_MS)) as { day: string; metric: string; value: number }[]
  const days = new Map<string, Record<'all' | Course, UsageDay>>()
  const breakdown: AdminOverview['breakdown'] = { levels: {}, courses: {}, apps: {}, paces: {}, paceMinutes: {} }
  const weekStart = utcDay(now - 6 * DAY_MS)
  for (const { day, metric, value } of rows) {
    if (metric === 'signups_refused') continue // not a report
    let d = days.get(day)
    if (!d) days.set(day, (d = { all: emptyDay(day), km: emptyDay(day), en: emptyDay(day) }))
    const [name, key] = metric.split(/:(.*)/)
    const field = FIELDS[name as keyof typeof FIELDS]
    if (metric === 'devices') d.all.devices = value
    else if (field) d[(key as Course | undefined) ?? 'all'][field] = value
    if (name === 'course') d[key as Course].devices = value
    const bucket = BREAKDOWNS[name as keyof typeof BREAKDOWNS]
    if (bucket && key && day >= weekStart) breakdown[bucket][key] = (breakdown[bucket][key] ?? 0) + value
  }
  // Before the numbers were kept per app there were only totals: on a day when one app had all the
  // reports they are its own; otherwise only its devices are known.
  for (const d of days.values()) for (const c of COURSES) if (d[c].devices && d[c].devices === d.all.devices) d[c] = { ...d.all }
  const list = [...days.values()]
  return { usage: list.map((d) => d.all), usageByApp: perCourse((c) => list.map((d) => d[c]).filter((d) => d.devices)), breakdown }
}

// ---------------------------------------------------------------- firsts

type FirstRow = { week: string; mark: string; value: number }

function firstRows(db: Db, course: Course, now: number): FirstRow[] {
  return db
    .prepare('SELECT week, mark, value FROM firsts WHERE course = ? AND week >= ? ORDER BY week DESC, value DESC')
    .all(course, utcDay(now - (MARK_WEEKS + 1) * 7 * DAY_MS)) as FirstRow[]
}

/** By starting week, newest first. A week with fewer than MIN_GROUP opens would be about single people. */
export function firstsNumbers(db: Db, now: number): AdminOverview['firsts'] {
  return perCourse((course) => {
    const weeks = new Map<string, FirstsWeek>()
    for (const { week, mark, value } of firstRows(db, course, now)) {
      let w = weeks.get(week)
      if (!w) weeks.set(week, (w = { week, marks: {} }))
      if (MARKS.includes(mark as Mark)) w.marks[mark as Mark] = value
    }
    return [...weeks.values()].filter((w) => (w.marks.opened ?? 0) >= MIN_GROUP)
  })
}

/** Days until everyone who started in a week has had the chance: the last of them began on its Sunday, and that day has to be over. Firsts.tsx (CHANCE) goes by the same. */
export const DAYS_TO_TELL = { back: 6 + 2, week: 6 + 8, month: 6 + 31 } as const

/** Which pace keeps people: of those with a first answer at it, how many came back. Weeks too young to tell are left out. */
export function paceNumbers(db: Db, now: number): AdminOverview['paceFirsts'] {
  return perCourse((course) => {
    const rows = firstRows(db, course, now)
    return PACES.flatMap((pace): PaceFirsts[] => {
      const answeredIn = rows.filter((r) => r.mark === `answer:${pace}`)
      const answered = answeredIn.reduce((n, r) => n + r.value, 0)
      if (answered < MIN_GROUP) return []
      const cameBack = (mark: keyof typeof DAYS_TO_TELL) => {
        const old = new Set(rows.filter((r) => Date.parse(`${r.week}T00:00:00Z`) + DAYS_TO_TELL[mark] * DAY_MS <= now).map((r) => r.week))
        const sum = (list: FirstRow[]) => list.reduce((n, r) => n + (old.has(r.week) ? r.value : 0), 0)
        return { n: sum(rows.filter((r) => r.mark === `${mark}:${pace}`)), of: sum(answeredIn) }
      }
      return [{ pace, answered, back: cameBack('back'), week: cameBack('week'), month: cameBack('month') }]
    })
  })
}

// ---------------------------------------------------------------- cards, problems, accounts

export function hardestNumbers(db: Db, now: number): Pick<AdminOverview, 'hardest' | 'hardestMin'> {
  const month = utcDay(now - 90 * DAY_MS).slice(0, 7)
  const min = { km: HARDEST_MIN_ANSWERS, en: HARDEST_MIN_ANSWERS }
  const list = (course: Course) => {
    const get = (atLeast: number) =>
      db
        .prepare(
          `SELECT card_id AS cardId, SUM(answers) AS answers, SUM(fails) AS fails FROM card_months
           WHERE month >= ? AND (card_id LIKE 'en-%') = ? GROUP BY card_id HAVING SUM(answers) >= ? AND SUM(fails) > 0
           ORDER BY 1.0 * SUM(fails) / SUM(answers) DESC, SUM(answers) DESC LIMIT ?`,
        )
        .all(month, course === 'en' ? 1 : 0, atLeast, HARDEST_LIMIT) as AdminOverview['hardest']
    const enough = get(HARDEST_MIN_ANSWERS)
    if (enough.length >= HARDEST_ENOUGH) return enough
    min[course] = HARDEST_MIN_EARLY
    return get(HARDEST_MIN_EARLY)
  }
  const hardest = COURSES.flatMap(list).sort((a, b) => b.fails / b.answers - a.fails / a.answers || b.answers - a.answers)
  return { hardest, hardestMin: min }
}

export function problemNumbers(db: Db, now: number): AdminProblem[] {
  const rows = db
    .prepare('SELECT day, course, app, kind, message, phone, count FROM problems WHERE day >= ? ORDER BY count DESC')
    .all(utcDay(now - (PROBLEM_DAYS - 1) * DAY_MS)) as { day: string; course: string; app: string; kind: AdminProblem['kind']; message: string; phone: string; count: number }[]
  type Group = Omit<AdminProblem, 'builds' | 'phones'> & { builds: Map<string, number>; phones: Map<string, number> }
  const groups = new Map<string, Group>()
  const add = (m: Map<string, number>, key: string, n: number) => key && m.set(key, (m.get(key) ?? 0) + n)
  for (const r of rows) {
    const key = `${r.kind}\n${r.message}`
    let g = groups.get(key)
    if (!g) groups.set(key, (g = { kind: r.kind, message: r.message, count: 0, lastDay: r.day, courses: [], builds: new Map(), phones: new Map() }))
    g.count += r.count
    if (r.day > g.lastDay) g.lastDay = r.day
    if (!g.courses.includes(r.course)) g.courses.push(r.course)
    add(g.builds, r.app, r.count)
    add(g.phones, r.phone, r.count)
  }
  const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 4)
  return [...groups.values()]
    .sort((a, b) => b.count - a.count || (a.lastDay < b.lastDay ? 1 : -1))
    .slice(0, PROBLEM_LIMIT)
    .map((g) => ({ ...g, builds: top(g.builds), phones: top(g.phones) }))
}

/** Who studied when, from the note a sync leaves per account and day. */
export function accountNumbers(db: Db, now: number): Pick<AdminOverview, 'accountDays'> & { active1: number; active7: number; active30: number } {
  const since = (days: number) => utcDay(now - (days - 1) * DAY_MS)
  const active = (days: number) => (db.prepare('SELECT COUNT(DISTINCT user_id) AS n FROM account_days WHERE day >= ?').get(since(days)) as { n: number }).n
  return {
    accountDays: db.prepare('SELECT day, COUNT(*) AS users FROM account_days WHERE day >= ? GROUP BY day ORDER BY day').all(since(30)) as AdminOverview['accountDays'],
    active1: active(1),
    active7: active(7),
    active30: active(30),
  }
}

// ---------------------------------------------------------------- what needs somebody

/** The same problem reported this often since yesterday is worth a look today (a phone sends each once a day). */
const PROBLEM_WORTH_A_LOOK = 5

export interface State {
  now: number
  troubles: readonly string[]
  lastBackup: number | null
  diskFreeBytes: number | null
  accounts: { total: number; maxUsers: number; refused7: number }
  openFlags: number
  maxOpenFlags: number
  flagsLastDay: number
  maxFlagsPerDay: number
  /** Since yesterday. */
  problems: { kind: string; message: string; count: number }[]
}

/** In plain words, worst first. Only what whoever runs the server can do something about, so that a line here means something. */
export function needsYou(s: State): string[] {
  const out: string[] = []
  const mb = s.diskFreeBytes === null ? '' : ` (${Math.round(s.diskFreeBytes / 1024 / 1024).toLocaleString('en-US')} MB)`
  if (s.troubles.includes('database')) out.push('The database can’t be written: answers aren’t being saved here.')
  if (s.troubles.includes('disk')) {
    const free = s.diskFreeBytes ?? Infinity
    const effect = free < MIN_FREE_FOR_ANSWERS ? ': new answers stay on people’s phones' : free < MIN_FREE_FOR_ACCOUNTS ? ': nobody can make an account' : ''
    out.push(`The disk is nearly full${mb}${effect}.`)
  }
  if (s.troubles.includes('backup')) out.push(s.lastBackup ? `The last nightly backup is ${Math.round((s.now - s.lastBackup) / DAY_MS)} days old.` : 'There is no nightly backup.')
  const { total, maxUsers, refused7 } = s.accounts
  if (total >= maxUsers) out.push(`Every account is taken (${total} of ${maxUsers})${refused7 ? `, and ${refused7} sign-ups were turned away this week` : ''}. Raise MAX_USERS.`)
  else if (total >= maxUsers * 0.9) out.push(`Accounts are running out: ${total} of ${maxUsers}. Raise MAX_USERS.`)
  if (s.openFlags >= s.maxOpenFlags) out.push(`The inbox is full (${s.openFlags}): new messages wait on people’s phones until you clear some.`)
  else if (s.openFlags >= s.maxOpenFlags * 0.8) out.push(`The inbox is nearly full: ${s.openFlags} of ${s.maxOpenFlags}.`)
  if (s.flagsLastDay >= s.maxFlagsPerDay) out.push(`${s.flagsLastDay} messages came in a day, the most it takes. Probably one person: look in the inbox.`)
  const server = s.problems.filter((p) => p.kind === 'server').reduce((n, p) => n + p.count, 0)
  if (server) out.push(`The server had ${server === 1 ? 'an error' : `${server} errors`} since yesterday (see Problems).`)
  const worst = s.problems.filter((p) => p.kind !== 'server' && p.count >= PROBLEM_WORTH_A_LOOK).sort((a, b) => b.count - a.count)
  if (worst.length) out.push(`Phones reported the same problem ${worst[0].count} times since yesterday${worst.length > 1 ? `, and ${worst.length - 1} other${worst.length > 2 ? 's' : ''} often` : ''} (see Problems).`)
  return out
}

export function problemsSinceYesterday(db: Db, now: number): State['problems'] {
  return db.prepare('SELECT kind, message, SUM(count) AS count FROM problems WHERE day >= ? GROUP BY kind, message').all(utcDay(now - DAY_MS)) as State['problems']
}

export const refusedSignups = (db: Db, now: number) =>
  (db.prepare(`SELECT COALESCE(SUM(value), 0) AS n FROM usage_days WHERE metric = 'signups_refused' AND day >= ?`).get(utcDay(now - 6 * DAY_MS)) as { n: number }).n
