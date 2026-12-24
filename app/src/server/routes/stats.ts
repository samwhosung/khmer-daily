import { Hono } from 'hono'
import { z } from 'zod'
import { MAX_REPORT_CARDS, MAX_REPORT_DAYS, PACES, type DailyReport } from '../../shared/api'
import { COURSES } from '../../shared/content'
import type { AppDeps } from '../app'
import { tx, utcDay } from '../db'
import { cardChecker } from '../decks'
import { type AppEnv, readJson } from '../http'
import { overallLimit } from '../security'

/** Device-days accepted per study day: far beyond real use, a ceiling on what strangers can add. */
export const MAX_DEVICES_PER_DAY = 50_000
/** Reports for days further back than this (or in the future, past time zones) are dropped. */
const ACCEPT_DAYS_BACK = MAX_REPORT_DAYS + 2
/** Different app builds counted per day; later ones go uncounted (strangers could make up any). */
export const MAX_APPS_PER_DAY = 20
/**
 * Report requests per minute from everyone together. Real use is about one per device per day;
 * this caps the work strangers can cause from many addresses. Refused devices retry next open.
 */
export const MAX_REPORT_REQUESTS_PER_MINUTE = 300

// What a report can add is bounded, so the database can't be grown at will: a day has fixed
// counters plus one per level, course, pace and (at most MAX_APPS_PER_DAY) app build, and per-card
// tallies only count cards that are in a deck.

const count = (max: number) => z.number().int().min(0).max(max)
/** `<note id>:<kind>`: the kind is open-ended, so a newer app's reports never fail on an older server. */
const CARD_ID = /^[\w.-]{1,120}:[a-z]{1,16}$/

const reportSchema = z
  .object({
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    reviews: count(5000),
    newCards: count(2000),
    minutes: count(1440),
    repeats: count(5000),
    repeatPasses: count(5000),
    // Any card kind a newer app may add (decisions/0009); each id is kept only if a deck has that card.
    cards: z
      .array(z.object({ id: z.string().regex(CARD_ID), answers: count(500).min(1), fails: count(500) }))
      .max(MAX_REPORT_CARDS),
    practice: z.object({ answers: count(5000), passes: count(5000), new: count(2000) }).optional(),
    practiceCards: z
      .array(z.object({ id: z.string().regex(CARD_ID), answers: count(500).min(1), fails: count(500) }))
      .max(MAX_REPORT_CARDS)
      .optional(),
    course: z.enum(['km', 'en'] satisfies typeof COURSES),
    level: count(9),
    app: z.string().regex(/^[\w.-]{1,24}$/),
    standalone: z.boolean(),
    account: z.boolean(),
    // A newer app's pace that this server doesn't know is left out, never refused.
    pace: z.enum(PACES).optional().catch(undefined),
  })
  .refine(
    (r) =>
      r.repeatPasses <= r.repeats &&
      [...r.cards, ...(r.practiceCards ?? [])].every((c) => c.fails <= c.answers) &&
      (!r.practice || (r.practice.passes <= r.practice.answers && r.practice.new <= r.practice.answers)),
    { message: 'inconsistent counts' },
  )

const batchSchema = z.object({ reports: z.array(reportSchema).max(MAX_REPORT_DAYS) })

/** The counters one report adds to its day. */
function metrics(r: DailyReport): [string, number][] {
  const totals: [string, number][] = [
    ['reviews', r.reviews],
    ['new', r.newCards],
    ['minutes', r.minutes],
    ['repeats', r.repeats],
    ['repeat_passes', r.repeatPasses],
    ['practice_answers', r.practice?.answers ?? 0],
    ['practice_passes', r.practice?.passes ?? 0],
    ['practice_new', r.practice?.new ?? 0],
    ['accounts', r.account ? 1 : 0],
    ['standalone', r.standalone ? 1 : 0],
  ]
  return [
    ['devices', 1],
    ...totals,
    // The same per app ("reviews:en"); an app's devices are `course:<app>`. Older days have only the totals.
    ...totals.map(([metric, value]): [string, number] => [`${metric}:${r.course}`, value]),
    // Per app: English Daily's levels aren't Khmer Daily's. (Before this, `level:<n>` meant Khmer Daily.)
    [`level:${r.course}:${r.level}`, 1],
    [`course:${r.course}`, 1],
    [`app:${r.app}`, 1],
    ...(r.pace ? ([[`pace:${r.course}:${r.pace}`, 1], [`pace_minutes:${r.course}:${r.pace}`, r.minutes]] as [string, number][]) : []),
  ]
}

/**
 * POST /api/stats/daily: anonymous daily totals from devices that haven't switched them off.
 * No account, device id or IP is read or kept: each report is folded into per-day counters and
 * per-card monthly tallies inside the request, so reports can't be told apart or linked later.
 * Always 204 for well-formed input, so a device with a wrong clock doesn't retry forever.
 */
export function statsRoutes({ db, config }: AppDeps) {
  const r = new Hono<AppEnv>()

  r.post('/stats/daily', overallLimit(MAX_REPORT_REQUESTS_PER_MINUTE), async (c) => {
    const now = Date.now()
    const { reports } = await readJson(c, batchSchema)
    const oldest = utcDay(now - ACCEPT_DAYS_BACK * 86_400_000)
    const newest = utcDay(now + 86_400_000)
    const days = new Set<string>()
    const fresh = reports.filter((rep) => rep.day >= oldest && rep.day <= newest && !days.has(rep.day) && days.add(rep.day))
    if (!fresh.length) return c.body(null, 204)

    const add = db.prepare(
      `INSERT INTO usage_days (day, metric, value) VALUES (?, ?, ?)
       ON CONFLICT (day, metric) DO UPDATE SET value = value + excluded.value`,
    )
    const addCard = db.prepare(
      `INSERT INTO card_months (month, card_id, answers, fails) VALUES (?, ?, ?, ?)
       ON CONFLICT (month, card_id) DO UPDATE SET answers = answers + excluded.answers, fails = fails + excluded.fails`,
    )
    const devices = db.prepare(`SELECT value FROM usage_days WHERE day = ? AND metric = 'devices'`)
    const appCounted = db.prepare(`SELECT 1 FROM usage_days WHERE day = ? AND metric = ?`)
    const apps = db.prepare(`SELECT COUNT(*) AS n FROM usage_days WHERE day = ? AND metric LIKE 'app:%'`)
    const inDeck = await cardChecker(config.contentDir)
    tx(db, () => {
      for (const rep of fresh) {
        const seen = (devices.get(rep.day) as { value: number } | undefined)?.value ?? 0
        if (seen >= MAX_DEVICES_PER_DAY) continue
        for (const [metric, value] of metrics(rep)) {
          if (!value) continue
          if (metric.startsWith('app:') && !appCounted.get(rep.day, metric) && (apps.get(rep.day) as { n: number }).n >= MAX_APPS_PER_DAY) continue
          add.run(rep.day, metric, value)
        }
        const month = rep.day.slice(0, 7)
        for (const card of [...rep.cards, ...(rep.practiceCards ?? [])]) if (inDeck(card.id)) addCard.run(month, card.id, card.answers, card.fails)
      }
    })
    return c.body(null, 204)
  })

  return r
}
