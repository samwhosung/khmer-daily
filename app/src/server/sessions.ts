import { createHash, randomBytes } from 'node:crypto'
import type { Context, MiddlewareHandler } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import type { Config } from './config'
import type { Db } from './db'
import type { AppEnv } from './http'

export const SESSION_COOKIE = 'kd_session'
const DAY_MS = 24 * 60 * 60 * 1000
const SESSION_TTL_MS = 180 * DAY_MS

export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

function cookieOptions(config: Config) {
  return {
    httpOnly: true,
    secure: config.origin.startsWith('https:'),
    sameSite: 'Lax',
    path: '/',
  } as const
}

function setSessionCookie(c: Context<AppEnv>, config: Config, token: string) {
  setCookie(c, SESSION_COOKIE, token, { ...cookieOptions(config), maxAge: SESSION_TTL_MS / 1000 })
}

/** Signs this browser in. Whoever was signed in on it before is signed out. */
export function startSession(c: Context<AppEnv>, db: Db, config: Config, userId: string, credentialId: string) {
  dropSession(c, db)
  const token = randomBytes(32).toString('base64url')
  const now = Date.now()
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now)
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, credential_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?)',
  ).run(sha256(token), userId, credentialId, now, now + SESSION_TTL_MS)
  setSessionCookie(c, config, token)
}

function dropSession(c: Context<AppEnv>, db: Db) {
  const token = getCookie(c, SESSION_COOKIE)
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token))
}

/**
 * Before credential `from` is deleted, and every session it signed in with it: the browser asking stays
 * signed in, from now on by the same person's credential `to`.
 */
export function keepSession(c: Context<AppEnv>, db: Db, from: string, to: string) {
  const token = getCookie(c, SESSION_COOKIE)
  if (token) db.prepare('UPDATE sessions SET credential_id = ? WHERE token_hash = ? AND credential_id = ?').run(to, sha256(token), from)
}

export function endSession(c: Context<AppEnv>, db: Db, config: Config) {
  dropSession(c, db)
  deleteCookie(c, SESSION_COOKIE, cookieOptions(config))
}

type SessionRow = { expires_at: number; id: string; name: string }

/** Resolves the session cookie into `c.var.user`; slides the expiry forward at most once a day. */
export function sessionMiddleware(db: Db, config: Config): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    c.set('user', null)
    const token = getCookie(c, SESSION_COOKIE)
    if (token) {
      const tokenHash = sha256(token)
      const row = db
        .prepare(
          `SELECT s.expires_at, u.id, u.name
           FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`,
        )
        .get(tokenHash) as SessionRow | undefined
      const now = Date.now()
      if (row && row.expires_at > now) {
        c.set('user', { id: row.id, name: row.name })
        if (row.expires_at - now < SESSION_TTL_MS - DAY_MS) {
          db.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?').run(now + SESSION_TTL_MS, tokenHash)
          setSessionCookie(c, config, token)
        }
      } else {
        if (row) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash)
        deleteCookie(c, SESSION_COOKIE, cookieOptions(config))
      }
    }
    await next()
  }
}
