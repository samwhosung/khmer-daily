import { Hono } from 'hono'
import { z } from 'zod'
import type { AdminRecorder } from '../../shared/api'
import { type AdminCheck, CHECK_LIMITS, CHECK_NOTE_ID, checkKey, type CheckState, textHash, VERDICTS, type Verdict, WHYS } from '../../shared/checks'
import type { AppDeps } from '../app'
import { askedFile, saidDifferently, settled } from '../checked'
import type { Db } from '../db'
import { type AppEnv, HttpError, readJson, requireAdmin } from '../http'
import { recorderOf } from './record'

// Checking phrases (ARCHITECTURE.md): whoever has a recorder's link, or one that /help made (help.ts), says
// whether the decks' texts are right. deploy/checks.sh prints what they'd say differently, /admin shows it.

/** Both decks have about 4,500 texts. More than this is a leaked link, not a person. */
export const MAX_CHECKS_PER_RECORDER = 8000
/** An open link's (/help): nobody asked who they are. And with this many answers in the table, from everybody, open links can't add more. */
export const MAX_CHECKS_PER_OPEN_LINK = 1000
export const MAX_OPEN_CHECKS = 100_000
const LIST = 500

const text = (max: number) =>
  z
    .string()
    .max(max)
    .transform((s) => s.normalize('NFC').trim())

const checkInput = z
  .object({
    noteId: z.string().regex(CHECK_NOTE_ID),
    km: text(CHECK_LIMITS.maxText).pipe(z.string().regex(/[ក-៿]/, 'must contain Khmer')),
    en: text(CHECK_LIMITS.maxText),
    ask: text(CHECK_LIMITS.maxAsk).optional(),
    verdict: z.enum(VERDICTS),
    why: z.enum(WHYS).optional(),
    theirs: text(CHECK_LIMITS.maxText).optional(),
    comment: text(CHECK_LIMITS.maxComment).optional(),
  })
  // Without more it is "I'd say it another way". Something with it has to say something.
  .refine((v) => v.verdict !== 'change' || (!!v.why && v.why !== 'all') || !!v.comment || (v.theirs ? v.theirs !== v.km : !v.why), 'say what is different')

/** For the list of recorders in /admin. */
export function checkCounts(db: Db, recorderId: string): AdminRecorder['checks'] {
  const out: AdminRecorder['checks'] = { ok: 0, change: 0, unsure: 0, lastAt: null }
  const rows = db.prepare('SELECT verdict, COUNT(*) AS n, MAX(updated_at) AS at FROM checks WHERE recorder_id = ? GROUP BY verdict').all(recorderId) as {
    verdict: Verdict
    n: number
    at: number
  }[]
  for (const { verdict, n, at } of rows) {
    out[verdict] = n
    out.lastAt = Math.max(out.lastAt ?? 0, at)
  }
  return out
}

/** What this person has answered. */
export function answersOf(db: Db, recorderId: string): CheckState['mine'] {
  const own = db.prepare('SELECT note_id, hash, verdict, updated_at FROM checks WHERE recorder_id = ?').all(recorderId) as {
    note_id: string
    hash: string
    verdict: Verdict
    updated_at: number
  }[]
  return Object.fromEntries(own.map((x) => [checkKey(x.note_id, x.hash), { verdict: x.verdict, at: x.updated_at }]))
}

/** /api/rec/:token/checks and /check: with a recorder's link, like recording. */
export function checkRoutes({ db, config }: AppDeps) {
  const r = new Hono<AppEnv>()

  r.get('/rec/:token/checks', async (c) => {
    const rec = recorderOf(db, c)
    const { checked } = await settled(db, config.contentDir, true)
    const body: CheckState = {
      ...(await askedFile(config.contentDir)),
      mine: answersOf(db, rec.id),
      checked: [...checked],
      said: saidDifferently(db, checked),
    }
    return c.json(body)
  })

  r.post('/rec/:token/check', async (c) => {
    const rec = recorderOf(db, c, { open: true })
    const { noteId, km, en, ask, verdict, why, theirs, comment } = await readJson(c, checkInput)
    const hash = textHash(km, en, ask)
    const before = db.prepare('SELECT updated_at FROM checks WHERE recorder_id = ? AND note_id = ? AND hash = ?').get(rec.id, noteId, hash) as
      | { updated_at: number }
      | undefined
    if (!before) {
      const { n } = db.prepare('SELECT COUNT(*) AS n FROM checks WHERE recorder_id = ?').get(rec.id) as { n: number }
      if (n >= (rec.open ? MAX_CHECKS_PER_OPEN_LINK : MAX_CHECKS_PER_RECORDER)) throw new HttpError(413, 'This link has reached its limit of checks')
      if (rec.open && (db.prepare('SELECT COUNT(*) AS n FROM checks').get() as { n: number }).n >= MAX_OPEN_CHECKS) throw new HttpError(413, 'There are more answers than anybody can read')
    }
    const now = Math.max(Date.now(), (before?.updated_at ?? 0) + 1)
    const differs = verdict === 'change'
    const reason = differs ? why !== 'all' && why : verdict === 'ok' && why === 'all' && why
    db.prepare(
      `INSERT INTO checks (recorder_id, note_id, hash, km, en, ask, verdict, why, theirs, comment, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (recorder_id, note_id, hash) DO UPDATE SET km = excluded.km, en = excluded.en, ask = excluded.ask, verdict = excluded.verdict,
         why = excluded.why, theirs = excluded.theirs, comment = excluded.comment, updated_at = excluded.updated_at, done_at = NULL`,
    ).run(rec.id, noteId, hash, km, en, ask || null, verdict, reason || null, (differs && theirs !== km && theirs) || null, (differs && comment) || null, now, now)
    return c.json({ ok: true as const, updatedAt: now })
  })

  return r
}

/** /api/admin/checks: who would say it differently, and how many said Right to the same. Admins only. */
export function checkAdminRoutes({ db, config }: AppDeps) {
  const r = new Hono<AppEnv>()

  r.get('/admin/checks', (c) => {
    requireAdmin(c, config)
    const body = db
      .prepare(
        `WITH fine AS (SELECT o.note_id, o.hash, COUNT(*) AS n, COUNT(o.why) AS every FROM checks o JOIN recorders w ON w.id = o.recorder_id
           WHERE o.verdict = 'ok' AND NOT (w.open = 1 AND w.revoked_at IS NOT NULL) GROUP BY o.note_id, o.hash)
         SELECT k.id, CASE WHEN r.open = 1 THEN COALESCE(r.thanks, '') ELSE r.name END AS recorderName, r.open, k.note_id AS noteId, k.km, k.en, k.ask, k.why, k.theirs, k.comment, COALESCE(f.n, 0) AS "right", COALESCE(f.every, 0) AS "all", k.updated_at AS updatedAt
         FROM checks k JOIN recorders r ON r.id = k.recorder_id LEFT JOIN fine f ON f.note_id = k.note_id AND f.hash = k.hash
         WHERE k.verdict = 'change' AND k.done_at IS NULL AND NOT (r.open = 1 AND r.revoked_at IS NOT NULL) ORDER BY k.updated_at DESC, k.id DESC LIMIT ${LIST}`,
      )
      .all() as unknown as (Omit<AdminCheck, 'open'> & { open: number })[]
    c.header('Cache-Control', 'no-store')
    return c.json(body.map((k): AdminCheck => ({ ...k, open: k.open === 1 })))
  })

  // `updatedAt`: the answer he saw. One that came in since stays on the list.
  r.post('/admin/checks/:id/done', async (c) => {
    requireAdmin(c, config)
    const { done, updatedAt } = await readJson(c, z.object({ done: z.boolean(), updatedAt: z.number().int() }))
    const res = db.prepare('UPDATE checks SET done_at = ? WHERE id = ? AND updated_at = ?').run(done ? Date.now() : null, c.req.param('id'), updatedAt)
    if (!res.changes) throw new HttpError(409, 'They changed their answer meanwhile. Refresh.')
    return c.json({ ok: true as const })
  })

  return r
}
