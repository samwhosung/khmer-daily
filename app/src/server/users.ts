import { createHash } from 'node:crypto'
import type { Me } from '../shared/api'
import type { Db } from './db'
import { HttpError } from './http'

type UserRow = { id: string; name: string; created_at: number }
type CredentialRow = { id: string; label: string; created_at: number; last_used_at: number | null; is_code: number }

/**
 * A backup code (decisions/0018) is a row in `credentials` like a passkey's, so sessions hang off it and
 * go with it. Its public key is empty and its id is the code's hash. No column of its own: an older
 * server gets along with such a row (it lists it among the passkeys, and can't sign anyone in with it).
 */
export const IS_CODE = 'length(public_key) = 0'
export const codeId = (code: string) => `code-${createHash('sha256').update(code).digest('base64url')}`

export function getMe(db: Db, userId: string, adminUserIds: ReadonlySet<string> = new Set()): Me {
  const user = db.prepare('SELECT id, name, created_at FROM users WHERE id = ?').get(userId) as UserRow | undefined
  if (!user) throw new HttpError(401, 'Not signed in')
  const credentials = db
    .prepare(`SELECT id, label, created_at, last_used_at, ${IS_CODE} AS is_code FROM credentials WHERE user_id = ? ORDER BY created_at`)
    .all(userId) as CredentialRow[]
  const passkeys = credentials.filter((c) => !c.is_code)
  const code = credentials.find((c) => c.is_code)
  return {
    id: user.id,
    name: user.name,
    createdAt: user.created_at,
    passkeys: passkeys.map((p) => ({ id: p.id, label: p.label, createdAt: p.created_at, lastUsedAt: p.last_used_at })),
    code: code ? { createdAt: code.created_at } : null,
    ...(adminUserIds.has(user.id) && { isAdmin: true }),
  }
}

export const userCount = (db: Db) => (db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n
