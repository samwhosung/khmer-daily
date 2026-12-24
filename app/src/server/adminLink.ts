import { createHmac, timingSafeEqual } from 'node:crypto'
import { type Context, Hono } from 'hono'
import { getCookie, setCookie } from 'hono/cookie'
import type { Config } from './config'
import type { AppEnv } from './http'

// Admin by link (decisions/0007): /api/admin-link/<ADMIN_TOKEN> sets a year-long cookie, so
// the browser of whoever runs the server opens /admin without an account. The cookie holds an HMAC of the token, never
// the token; changing ADMIN_TOKEN signs every browser out. The link lives under /api/ because
// the service worker answers every other page address itself once the app has been opened.

export const ADMIN_COOKIE = 'kd_admin'
const YEAR_S = 365 * 24 * 60 * 60

const cookieValue = (token: string) => createHmac('sha256', token).update('kd-admin-cookie').digest('base64url')

function same(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

/** Whether this request carries a valid admin cookie. */
export function hasAdminCookie(c: Context<AppEnv>, config: Config): boolean {
  const value = getCookie(c, ADMIN_COOKIE)
  return !!config.adminToken && !!value && same(value, cookieValue(config.adminToken))
}

/** GET /api/admin-link/:token: right token → admin cookie and off to /admin; anything else is a plain 404. */
export function adminLinkRoutes(config: Config) {
  const r = new Hono<AppEnv>()
  r.get('/admin-link/:token', (c) => {
    const token = c.req.param('token')
    if (!config.adminToken || !same(token, config.adminToken)) return c.text('Not found', 404)
    setCookie(c, ADMIN_COOKIE, cookieValue(config.adminToken), {
      httpOnly: true,
      secure: config.origin.startsWith('https:'),
      sameSite: 'Lax',
      path: '/',
      maxAge: YEAR_S,
    })
    c.header('Cache-Control', 'no-store')
    c.header('Referrer-Policy', 'no-referrer')
    return c.redirect('/admin', 302)
  })
  return r
}
