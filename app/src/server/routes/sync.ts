import { Hono } from 'hono'
import { z } from 'zod'
import { EVENT_KIND_PATTERN, type Settings, type StudyEvent, type SyncResponse, type VersionedSettings } from '../../shared/api'
import { type Course, courseForHost } from '../../shared/content'
import type { AppDeps } from '../app'
import { tx, utcDay } from '../db'
import { MIN_FREE_FOR_ANSWERS } from '../disk'
import { type AppEnv, HttpError, readJson, requireUser } from '../http'

/** Max events returned per response; the client keeps calling while `hasMore`. */
export const SYNC_PAGE_SIZE = 5000
/** Per-account cap (sign-ups are open): years of daily study, about 29 MB. */
export const MAX_EVENTS_PER_USER = 100_000

/** /admin shows a month of studying per account (account_days); older answers needn't be noted there. */
const ACCOUNT_DAYS_MS = 40 * 86_400_000

/** The latest time a Date can hold, far below what node:sqlite can't read back (an account with one such row never synced again). */
const MAX_TIME = 8.64e15

const eventSchema = z
  .object({
    id: z.string().regex(/^[\w-]{8,64}$/),
    cardId: z.string().min(1).max(200),
    // Not an enum: a kind added by a newer client must survive a server rollback (EVENT_KIND_PATTERN).
    kind: z.string().regex(EVENT_KIND_PATTERN).transform((k) => k as StudyEvent['kind']),
    rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
    at: z.number().nonnegative().max(MAX_TIME),
    // An odd time (the phone's clock jumped back during the card) is dropped, never the answer: one
    // refused event would hold up every later one for good.
    durationMs: z.number().nonnegative().max(86_400_000).optional().catch(undefined),
    deviceId: z.string().min(1).max(100),
  })
  .refine((e) => (e.kind === 'review') === (e.rating !== undefined), {
    message: 'rating is required on reviews, and only on reviews',
  })

// Known fields are type-checked; unknown ones pass through so a newer client can add settings.
const settingsSchema = z
  .looseObject({
    newPerDay: z.number().int().min(0).max(1000),
    maxReviewsPerDay: z.number().int().min(0).max(10_000),
    autoplay: z.boolean(),
    showRomanizationOnListen: z.boolean(),
    desiredRetention: z.number().min(0.5).max(0.99),
    dayStartsAtHour: z.number().int().min(0).max(23),
    theme: z.enum(['system', 'light', 'dark']),
    showKhmerScript: z.boolean(),
    shareStats: z.boolean(),
    levels: z.record(z.string().regex(/^[a-z]{2,8}$/), z.number().int().min(0).max(9)),
    practicePerDay: z.number().int().min(0).max(50),
    minutesPerDay: z.number().int().min(0).max(240),
    adult: z.boolean(),
    learner: z.enum(['man', 'woman']),
    topics: z.array(z.string().max(40)).max(40),
  })
  .partial()

const syncRequest = z.object({
  since: z.number().int().nonnegative(),
  last: z.string().max(64).optional(),
  events: z.array(eventSchema).max(SYNC_PAGE_SIZE),
  settings: z.object({ value: settingsSchema, updatedAt: z.number().nonnegative().max(MAX_TIME) }).optional(),
  account: z.string().max(100).optional(),
})

/** SyncResponse plus paging. */
export interface SyncPage extends SyncResponse {
  hasMore: boolean
}

type EventRow = {
  seq: number
  id: string
  card_id: string
  kind: StudyEvent['kind']
  rating: StudyEvent['rating'] | null
  at: number
  duration_ms: number | null
  device_id: string
}

function toEvent(r: EventRow): StudyEvent {
  return {
    id: r.id,
    cardId: r.card_id,
    kind: r.kind,
    ...(r.rating !== null && { rating: r.rating }),
    at: r.at,
    ...(r.duration_ms !== null && { durationMs: r.duration_ms }),
    deviceId: r.device_id,
  }
}

export function syncRoutes({ db, freeDisk }: AppDeps) {
  const r = new Hono<AppEnv>()

  // Khmer Daily's settings stay in the original table, so a rolled-back server keeps them.
  const readSettings = (userId: string, course: Course) =>
    (course === 'km'
      ? db.prepare('SELECT json, updated_at FROM settings WHERE user_id = ?').get(userId)
      : db.prepare('SELECT json, updated_at FROM course_settings WHERE user_id = ? AND course = ?').get(userId, course)) as
      | { json: string; updated_at: number }
      | undefined
  const writeSettings = (userId: string, course: Course, json: string, updatedAt: number) =>
    course === 'km'
      ? db
          .prepare(
            `INSERT INTO settings (user_id, json, updated_at) VALUES (?, ?, ?)
             ON CONFLICT (user_id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at
             WHERE excluded.updated_at > settings.updated_at`,
          )
          .run(userId, json, updatedAt)
      : db
          .prepare(
            `INSERT INTO course_settings (user_id, course, json, updated_at) VALUES (?, ?, ?, ?)
             ON CONFLICT (user_id, course) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at
             WHERE excluded.updated_at > course_settings.updated_at`,
          )
          .run(userId, course, json, updatedAt)

  r.post('/sync', async (c) => {
    const user = requireUser(c)
    const req = await readJson(c, syncRequest)
    if (req.account && req.account !== user.id) throw new HttpError(401, 'Signed in to another account.')
    // Nearly full: nothing new comes in, but everyone can still fetch what's theirs. Phones keep trying.
    if (req.events.length && freeDisk() < MIN_FREE_FOR_ANSWERS) throw new HttpError(507, 'The server is full right now.')
    const now = Date.now()
    // Each app keeps its own settings: one account's events are shared, but English Daily's
    // daily limit, theme or level must never replace Khmer Daily's. csrfGuard has vetted the origin.
    const course = courseForHost(new URL(c.req.header('origin') ?? 'http://localhost').hostname)

    const maxSeq = tx(db, () => {
      let seq = (db.prepare('SELECT COALESCE(MAX(seq), 0) AS seq FROM events WHERE user_id = ?').get(user.id) as {
        seq: number
      }).seq
      // The phone has heard of more than there is: the database was reset, or an older backup put back. Take
      // nothing yet. Its cursor would be passed by the new rows, and it would never learn that others are gone.
      if (req.since > seq) return seq
      // The same, but others have studied on since, and the count is past his cursor again: another event stands there.
      const at = req.last && (db.prepare('SELECT id FROM events WHERE user_id = ? AND seq = ?').get(user.id, req.since) as { id: string } | undefined)
      if (at && at.id !== req.last) return null
      const insert = db.prepare(
        `INSERT OR IGNORE INTO events (user_id, seq, id, card_id, kind, rating, at, duration_ms, device_id, received_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      const days = new Set<string>()
      for (const e of req.events) {
        const duration = e.durationMs === undefined ? null : Math.round(e.durationMs)
        const { changes } = insert.run(
          user.id, seq + 1, e.id, e.cardId, e.kind, e.rating ?? null, Math.round(e.at), duration, e.deviceId, now,
        )
        if (!changes) continue
        seq++
        if (e.at > now - ACCOUNT_DAYS_MS && e.at < now + 86_400_000) days.add(utcDay(e.at))
      }
      // seq counts this user's stored events (one per insert). Asked last, and all undone again if it's too many:
      // answers sent twice because the reply got lost don't count.
      if (seq > MAX_EVENTS_PER_USER) throw new HttpError(413, 'This account’s history is full.')
      for (const day of days) db.prepare('INSERT OR IGNORE INTO account_days (day, user_id) VALUES (?, ?)').run(day, user.id)
      if (req.settings) writeSettings(user.id, course, JSON.stringify(req.settings.value), req.settings.updatedAt)
      return seq
    })

    if (maxSeq === null) return c.json({ cursor: 0, events: [], settings: null, hasMore: false } satisfies SyncPage)

    const rows = db
      .prepare(
        `SELECT seq, id, card_id, kind, rating, at, duration_ms, device_id FROM events
         WHERE user_id = ? AND seq > ? ORDER BY seq LIMIT ?`,
      )
      .all(user.id, req.since, SYNC_PAGE_SIZE + 1) as EventRow[]
    const hasMore = rows.length > SYNC_PAGE_SIZE
    const page = rows.slice(0, SYNC_PAGE_SIZE)

    const stored = readSettings(user.id, course)
    const settings: VersionedSettings | null = stored
      ? { value: JSON.parse(stored.json) as Settings, updatedAt: stored.updated_at }
      : null

    // With no new rows the cursor is the user's max seq; below `since` means the server was reset.
    const body: SyncPage = { cursor: page.at(-1)?.seq ?? maxSeq, events: page.map(toEvent), settings, hasMore }
    return c.json(body)
  })

  return r
}
