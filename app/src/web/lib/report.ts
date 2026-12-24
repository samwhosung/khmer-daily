// Anonymous daily stats: one small report per finished study day, from this device's own answers.
// What's sent and what isn't is the contract in shared/api.ts (DailyReport); the server folds
// each report into totals at once (server/routes/stats.ts). Off switch: settings.shareStats.
import { MAX_REPORT_CARDS, MAX_REPORT_DAYS, paceOf, type DailyReport, type Pace, type Settings, type StudyEvent } from '@shared/api'
import { api } from './api'
import { getMeta, setMeta } from './db'
import { eventLog, getDeviceId, loadEvents } from './events'
import { studyDay } from './day'
import { mostNew } from './minutes'
import { session } from './session'
import { loadSettings, settingsStore } from './settings'
import { APP_COURSE } from './app'
import { isStandalone } from './install'
import { type Course, isCourseCard, isPracticeKind, parseCardId } from '@shared/content'

export { studyDay }

export interface ReportContext {
  deviceId: string
  settings: Settings
  now: number
  /** Last day already covered; only later days are reported. */
  reportedThrough: string | null
  /** This app's course: only its cards count (one account can use both apps). */
  course: Course
  level: number
  app: string
  standalone: boolean
  account: boolean
  pace?: Pace
}

/**
 * Reports for finished days after `reportedThrough` (newest MAX_REPORT_DAYS only), counting
 * answers given on this device. Events from other devices still decide whether a card was
 * met before. Days without answers here produce no report.
 */
export function buildReports(events: readonly StudyEvent[], ctx: ReportContext): DailyReport[] {
  const today = studyDay(ctx.now, ctx.settings)
  const met = new Set<string>()
  type Day = {
    reviews: number
    ms: number
    newCards: number
    repeats: number
    repeatPasses: number
    practice: { answers: number; passes: number; new: number }
    cards: Map<string, { answers: number; fails: number }>
    practiceCards: Map<string, { answers: number; fails: number }>
  }
  const days = new Map<string, Day>()
  for (const e of events) {
    if (!isCourseCard(e.cardId, ctx.course)) continue
    if (e.kind === 'forget') {
      met.delete(e.cardId)
      continue
    }
    if (e.kind !== 'review' || !e.rating) continue
    const seen = met.has(e.cardId)
    met.add(e.cardId)
    if (e.deviceId !== ctx.deviceId) continue
    const day = studyDay(e.at, ctx.settings)
    if (day >= today || (ctx.reportedThrough && day <= ctx.reportedThrough)) continue
    let d = days.get(day)
    if (!d) days.set(day, (d = { reviews: 0, ms: 0, newCards: 0, repeats: 0, repeatPasses: 0, practice: { answers: 0, passes: 0, new: 0 }, cards: new Map(), practiceCards: new Map() }))
    d.reviews++
    d.ms += e.durationMs ?? 0
    // Practice cards (decisions/0009) are self-graded on "anything that works": counted apart,
    // so new phrases and the retention measure keep meaning what they meant.
    if (isPracticeKind(parseCardId(e.cardId).kind)) {
      d.practice.answers++
      if (e.rating > 1) d.practice.passes++
      if (!seen) d.practice.new++
    } else if (seen) {
      d.repeats++
      if (e.rating > 1) d.repeatPasses++
    } else d.newCards++
    // Practice card tallies go apart from `cards`: an older server strips the unknown list
    // instead of failing the whole report on a card kind it doesn't know (decisions/0009).
    const tally = isPracticeKind(parseCardId(e.cardId).kind) ? d.practiceCards : d.cards
    const c = tally.get(e.cardId) ?? { answers: 0, fails: 0 }
    c.answers++
    if (e.rating === 1) c.fails++
    tally.set(e.cardId, c)
  }
  return [...days.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .slice(-MAX_REPORT_DAYS)
    .map(([day, d]) => ({
      day,
      reviews: d.reviews,
      newCards: d.newCards,
      minutes: Math.min(1440, Math.round(d.ms / 60_000)),
      repeats: d.repeats,
      repeatPasses: d.repeatPasses,
      ...(d.practice.answers > 0 && { practice: d.practice }),
      cards: [...d.cards.entries()]
        .sort((a, b) => b[1].answers - a[1].answers)
        .slice(0, MAX_REPORT_CARDS)
        .map(([id, c]) => ({ id, answers: Math.min(500, c.answers), fails: Math.min(500, c.fails) })),
      ...(d.practiceCards.size > 0 && {
        practiceCards: [...d.practiceCards.entries()]
          .sort((a, b) => b[1].answers - a[1].answers)
          .slice(0, MAX_REPORT_CARDS)
          .map(([id, c]) => ({ id, answers: Math.min(500, c.answers), fails: Math.min(500, c.fails) })),
      }),
      course: ctx.course,
      level: ctx.level,
      app: ctx.app,
      standalone: ctx.standalone,
      account: ctx.account,
      ...(ctx.pace && { pace: ctx.pace }),
    }))
}

/** The day before `day` (YYYY-MM-DD). */
function previousDay(day: string): string {
  const d = new Date(`${day}T12:00:00`)
  d.setDate(d.getDate() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

let inFlight: Promise<void> | null = null
let doneFor: string | null = null

/**
 * Send any unreported finished days (at most once per study day per app session; failures
 * retry on the next open). With sharing off, the days are marked covered without sending,
 * so switching it back on never sends the past.
 */
export function sendDailyReports(now = Date.now()): Promise<void> {
  inFlight ??= (async () => {
    try {
      await Promise.all([loadEvents(), loadSettings()])
      const settings = settingsStore.get().value
      const today = studyDay(now, settings)
      if (doneFor === today) return
      const yesterday = previousDay(today)
      const reportedThrough = (await getMeta('reportedThrough')) ?? null
      if (reportedThrough && reportedThrough >= yesterday) {
        doneFor = today
        return
      }
      if (settings.shareStats) {
        const reports = buildReports(eventLog.get().events, {
          deviceId: await getDeviceId(),
          settings,
          now,
          reportedThrough,
          course: APP_COURSE,
          level: settings.levels?.[APP_COURSE] ?? 0,
          app: __APP_BUILD__,
          standalone: isStandalone(),
          account: session.get().status === 'signed-in',
          pace: paceOf(mostNew(settings)),
        })
        if (reports.length) await api('/api/stats/daily', { body: { reports }, credentials: 'omit' })
      }
      await setMeta('reportedThrough', yesterday)
      doneFor = today
    } catch {
      // Offline or the server said no: try again next time the app opens.
    } finally {
      inFlight = null
    }
  })()
  return inFlight
}

let started = false

/** Send on app start and whenever the app comes back to the foreground (a new day may have begun). */
export function startDailyReports(): void {
  if (started) return
  started = true
  void sendDailyReports()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void sendDailyReports()
  })
}
