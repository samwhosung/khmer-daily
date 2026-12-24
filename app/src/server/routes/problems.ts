import { Hono } from 'hono'
import { z } from 'zod'
import { cleanMessage, PROBLEM_KINDS, type ProblemKind } from '../../shared/api'
import { COURSES } from '../../shared/content'
import type { AppDeps } from '../app'
import { type Db, utcDay } from '../db'
import { type AppEnv, readJson } from '../http'
import { overallLimit } from '../security'

export const MAX_PROBLEM_REQUESTS_PER_MINUTE = 300
/** Different problems kept per day. Past that they're only counted, together. */
export const MAX_PROBLEMS_PER_DAY = 200
const MORE = '(more kinds than fit in a day)'

const problemSchema = z.object({
  course: z.enum(['km', 'en'] satisfies typeof COURSES),
  // A kind that only a newer app knows still counts, as a crash.
  kind: z.enum(PROBLEM_KINDS).catch('crash'),
  message: z.string().max(2000),
  app: z.string().regex(/^[\w.-]{1,24}$/),
  phone: z.string().max(80),
})

/** One more of this problem today. */
export function countProblem(db: Db, p: { course: string; kind: ProblemKind | 'server'; message: string; app: string; phone: string }): void {
  const day = utcDay(Date.now())
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM problems WHERE day = ?').get(day) as { n: number }
  const again = db.prepare('UPDATE problems SET count = count + 1 WHERE day = ? AND course = ? AND app = ? AND kind = ? AND message = ? AND phone = ?')
  if (again.run(day, p.course, p.app, p.kind, p.message, p.phone).changes) return
  const row = n < MAX_PROBLEMS_PER_DAY ? p : { ...p, app: '', message: MORE, phone: '' }
  db.prepare(
    `INSERT INTO problems (day, course, app, kind, message, phone, count) VALUES (?, ?, ?, ?, ?, ?, 1)
     ON CONFLICT (day, course, app, kind, message, phone) DO UPDATE SET count = count + 1`,
  ).run(day, row.course, row.app, row.kind, row.message, row.phone)
}

/** POST /api/stats/problem: something broke on a phone. Counted by day, without any trace of whose phone it was. */
export function problemRoutes({ db }: AppDeps) {
  const r = new Hono<AppEnv>()
  r.post('/stats/problem', overallLimit(MAX_PROBLEM_REQUESTS_PER_MINUTE), async (c) => {
    const p = await readJson(c, problemSchema)
    // Cleaned again here: the promise mustn't hang on what an app sends.
    countProblem(db, { ...p, message: cleanMessage(p.message) || '(no message)', phone: p.phone.replace(/[^\w .,()-]/g, '').trim() })
    return c.body(null, 204)
  })
  return r
}
