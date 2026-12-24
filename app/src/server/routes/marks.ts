import { Hono } from 'hono'
import { z } from 'zod'
import { MARK_WEEKS, MARKS, PACE_MARKS, PACES, type Mark } from '../../shared/api'
import { COURSES } from '../../shared/content'
import type { AppDeps } from '../app'
import { tx, utcDay } from '../db'
import { type AppEnv, readJson } from '../http'
import { overallLimit } from '../security'

/** From everyone together, a minute. A new person makes two or three requests in the first minute and hardly any after. */
export const MAX_MARK_REQUESTS_PER_MINUTE = 1200

const WEEK_MS = 7 * 86_400_000

const marksSchema = z.object({
  course: z.enum(['km', 'en'] satisfies typeof COURSES),
  week: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  // A first that only a newer app knows is left out, never refused.
  marks: z
    .array(z.string().max(24))
    .max(30)
    .transform((names) => MARKS.filter((m) => names.includes(m))),
  pace: z.enum(PACES).optional().catch(undefined),
})

/** This week's Monday and the nine before it, and next week's for whoever is already in it (time zones). */
export function isCountedWeek(week: string, now: number): boolean {
  const at = Date.parse(`${week}T00:00:00Z`)
  return !Number.isNaN(at) && new Date(at).getUTCDay() === 1 && week <= utcDay(now + 86_400_000) && at > now - 86_400_000 - MARK_WEEKS * WEEK_MS
}

/**
 * POST /api/stats/marks: a browser's firsts (opened, first answer, came back…), each sent once.
 * Added to the count of the week it started, and nothing else is kept: two firsts from the same
 * phone can't be linked. Always 204 for well-formed input, so nobody retries forever.
 */
export function markRoutes({ db }: AppDeps) {
  const r = new Hono<AppEnv>()

  r.post('/stats/marks', overallLimit(MAX_MARK_REQUESTS_PER_MINUTE), async (c) => {
    const { course, week, marks, pace } = await readJson(c, marksSchema)
    if (!marks.length || !isCountedWeek(week, Date.now())) return c.body(null, 204)
    const add = db.prepare(
      `INSERT INTO firsts (week, course, mark, value) VALUES (?, ?, ?, 1)
       ON CONFLICT (week, course, mark) DO UPDATE SET value = value + 1`,
    )
    tx(db, () => {
      for (const mark of marks) add.run(week, course, mark)
      if (pace) for (const mark of marks) if ((PACE_MARKS as readonly Mark[]).includes(mark)) add.run(week, course, `${mark}:${pace}`)
    })
    return c.body(null, 204)
  })

  return r
}
