import { Hono } from 'hono'
import { z } from 'zod'
import { APP_FEEDBACK_ID } from '../../shared/api'
import type { AppDeps } from '../app'
import { tx } from '../db'
import { type AppEnv, HttpError, readJson, requireUser } from '../http'
import { endSession, keepSession } from '../sessions'
import { getMe, IS_CODE } from '../users'

export function accountRoutes({ db, config }: AppDeps) {
  const r = new Hono<AppEnv>()

  const me = (id: string) => getMe(db, id, config.adminUserIds)

  r.get('/me', (c) => c.json(me(requireUser(c).id)))

  // Everything about the person goes: name, passkeys, code, sessions, answers and settings by cascade, and
  // what they wrote to us. Their notes on single phrases stay (they fix the deck), with nothing that says whose.
  r.delete('/me', (c) => {
    const user = requireUser(c)
    tx(db, () => {
      const { km, en } = APP_FEEDBACK_ID
      // Also what he wrote from his phones before he had the account.
      db.prepare(
        `DELETE FROM flags WHERE note_id IN (?, ?) AND (user_id = ? OR
           (user_id IS NULL AND device_id IN (SELECT device_id FROM events WHERE user_id = ?)))`,
      ).run(km, en, user.id, user.id)
      db.prepare('UPDATE flags SET device_id = NULL, user_id = NULL, phone = NULL WHERE user_id = ?').run(user.id)
      db.prepare('DELETE FROM users WHERE id = ?').run(user.id)
    })
    endSession(c, db, config)
    return c.json({ ok: true })
  })

  r.patch('/passkeys/:id', async (c) => {
    const user = requireUser(c)
    const { label } = await readJson(c, z.object({ label: z.string().trim().min(1).max(60) }))
    const { changes } = db
      .prepare(`UPDATE credentials SET label = ? WHERE id = ? AND user_id = ? AND NOT ${IS_CODE}`)
      .run(label, c.req.param('id'), user.id)
    if (!changes) throw new HttpError(404, 'Passkey not found')
    return c.json(me(user.id))
  })

  // Also ends the sessions that were signed in with this passkey (e.g. a lost phone), except the one asking.
  // One way back in always stays: another passkey, or the backup code.
  r.delete('/passkeys/:id', (c) => {
    const user = requireUser(c)
    tx(db, () => {
      const id = c.req.param('id')
      const owned = db.prepare(`SELECT id, ${IS_CODE} AS is_code FROM credentials WHERE user_id = ? ORDER BY created_at`).all(user.id) as {
        id: string
        is_code: number
      }[]
      if (!owned.some((p) => p.id === id && !p.is_code)) throw new HttpError(404, 'Passkey not found')
      const other = owned.find((p) => p.id !== id)
      if (!other) throw new HttpError(409, "You can't remove your only passkey.")
      keepSession(c, db, id, other.id)
      db.prepare('DELETE FROM credentials WHERE id = ?').run(id)
    })
    return c.json(me(user.id))
  })

  return r
}
