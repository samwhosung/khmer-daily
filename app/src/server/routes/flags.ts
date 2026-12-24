import { Hono } from 'hono'
import { z } from 'zod'
import type { AppDeps } from '../app'
import type { Db } from '../db'
import { MAX_SHOWN } from '../../shared/api'
import { type AppEnv, HttpError, readJson } from '../http'

/** Waiting to be looked at, from everyone together: more than one person can read, small enough for the server's disk. */
export const MAX_OPEN_FLAGS = 5000
/** Accepted in 24 hours, from everyone together: one bored person can't bury a week of messages. */
export const MAX_FLAGS_PER_DAY = 500

const DAY_MS = 86_400_000

const flagInput = z.object({
  id: z.string().regex(/^[\w-]{8,64}$/),
  noteId: z.string().min(1).max(200),
  kind: z.enum(['wrong', 'unnatural', 'comment']),
  text: z.string().trim().max(2000).optional(),
  cardKind: z.string().regex(/^[a-z]{1,16}$/).optional(),
  suggestion: z.string().trim().max(500).optional(),
  shown: z.string().trim().max(MAX_SHOWN).optional(),
  deckVersion: z.string().max(40).optional(),
  deviceId: z.string().max(100).optional(),
  phone: z.string().trim().max(120).optional(),
})

const count = (db: Db, sql: string, ...args: number[]) => (db.prepare(sql).get(...args) as { n: number }).n
export const openFlags = (db: Db) => count(db, 'SELECT COUNT(*) AS n FROM flags WHERE cleared_at IS NULL')
export const flagsLastDay = (db: Db, now = Date.now()) => count(db, 'SELECT COUNT(*) AS n FROM flags WHERE created_at > ?', now - DAY_MS)

/** POST /api/flags: no account needed. */
export function flagRoutes({ db }: AppDeps) {
  const r = new Hono<AppEnv>()

  r.post('/flags', async (c) => {
    const f = await readJson(c, flagInput)
    if (db.prepare('SELECT 1 FROM flags WHERE id = ?').get(f.id)) return c.body(null, 204) // sent again: it's here
    // 503, not 413: phones keep a message the server has no room for just now, and send it again later.
    if (openFlags(db) >= MAX_OPEN_FLAGS || flagsLastDay(db) >= MAX_FLAGS_PER_DAY) {
      c.header('Retry-After', '3600')
      throw new HttpError(503, 'Too many messages waiting to be looked at. Try again later.')
    }
    db.prepare(
      `INSERT OR IGNORE INTO flags (id, note_id, kind, text, suggestion, deck_version, device_id, user_id, created_at, card_kind, phone, shown)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      f.id,
      f.noteId,
      f.kind,
      f.text || null,
      f.suggestion || null,
      f.deckVersion ?? null,
      f.deviceId ?? null,
      c.get('user')?.id ?? null, // older apps send the cookie along
      Date.now(),
      f.cardKind ?? null,
      f.phone || null,
      f.shown || null,
    )
    return c.body(null, 204)
  })

  return r
}
