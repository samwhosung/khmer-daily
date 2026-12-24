import type { Context, MiddlewareHandler } from 'hono'
import { type AppEnv, HttpError, clientIp } from './http'

/**
 * `scriptHashes` allow index.html's inline theme snippet (hashed from the built file at
 * startup, so editing the snippet can't silently break it). Inline *styles* are allowed
 * because React `style` props need them; that is low risk with scripts locked down.
 */
export function buildCsp(scriptHashes: string[]): string {
  return [
    "default-src 'self'",
    ["script-src 'self'", ...scriptHashes.map((h) => `'${h}'`)].join(' '),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')
}

export function securityHeaders(csp: string, https: boolean): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    await next()
    const h = c.res.headers
    h.set('Content-Security-Policy', csp)
    h.set('X-Content-Type-Options', 'nosniff')
    // same-origin keeps our paths out of Referer headers sent to other sites.
    h.set('Referrer-Policy', 'same-origin')
    // The microphone is for "Say it" (record yourself and compare); this origin only, no frames.
    h.set('Permissions-Policy', 'microphone=(self), camera=(), geolocation=(), payment=()')
    h.set('Cross-Origin-Opener-Policy', 'same-origin')
    if (https) h.set('Strict-Transport-Security', 'max-age=31536000')
  }
}

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/**
 * CSRF guard for /api/*: browsers always send Origin on non-GET requests, and a JSON
 * Content-Type can't be sent cross-site without a CORS preflight (which we never allow).
 * DELETE has no body, and cross-site DELETE always needs a preflight, so it only needs Origin.
 */
export function csrfGuard(origins: readonly string[]): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    if (MUTATING.has(c.req.method)) {
      if (!origins.includes(c.req.header('origin') ?? '')) throw new HttpError(403, 'Request origin not allowed')
      const type = c.req.header('content-type') ?? ''
      if (c.req.method !== 'DELETE' && !/^application\/json\s*(;|$)/i.test(type))
        throw new HttpError(415, 'Content-Type must be application/json')
    }
    await next()
  }
}

/**
 * Who counts as one client: the address, or for IPv6 its /64. That's what one home or phone gets, so a
 * single machine can't pass for a crowd by changing the rest.
 */
export function addressKey(ip: string): string {
  const v4 = /(?:^|:)(\d+\.\d+\.\d+\.\d+)$/.exec(ip)?.[1] // also ::ffff:203.0.113.1
  if (v4 || !ip.includes(':')) return v4 ?? ip
  const [head, tail] = ip.split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const zeros = tail === undefined ? [] : Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0')
  return `${[...left, ...zeros, ...right].slice(0, 4).map((g) => g.toLowerCase().replace(/^0+(?=.)/, '')).join(':')}::/64`
}

/** So much per address in a fixed window. In memory, so it resets on restart (fine for one instance). */
export function addressLimit(limit: number, windowMs: number) {
  const windows = new Map<string, { count: number; resetAt: number }>()
  const current = (c: Context<AppEnv>) => {
    const key = addressKey(clientIp(c))
    const w = windows.get(key)
    return { key, w: w && w.resetAt > Date.now() ? w : undefined }
  }
  return {
    /** Refuses the request when the address has used up its window. */
    check(c: Context<AppEnv>): void {
      const { w } = current(c)
      if (!w || w.count < limit) return
      c.header('Retry-After', String(Math.ceil((w.resetAt - Date.now()) / 1000)))
      throw new HttpError(429, 'Too many requests. Please wait a while and try again.')
    },
    count(c: Context<AppEnv>): void {
      const { key, w } = current(c)
      if (w) return void w.count++
      const now = Date.now()
      if (windows.size > 10_000) for (const [k, v] of windows) if (v.resetAt <= now) windows.delete(k)
      windows.set(key, { count: 1, resetAt: now + windowMs })
    },
  }
}

/** Every request counts. */
export function rateLimit(limit: number, windowMs = 60_000): MiddlewareHandler<AppEnv> {
  const requests = addressLimit(limit, windowMs)
  return async (c, next) => {
    requests.check(c)
    requests.count(c)
    await next()
  }
}

/** A ceiling per minute on one kind of request from everyone together: the work strangers can cause from many addresses. */
export function overallLimit(limit: number): MiddlewareHandler<AppEnv> {
  let window = { start: 0, count: 0 }
  return async (c, next) => {
    const now = Date.now()
    if (now - window.start >= 60_000) window = { start: now, count: 0 }
    if (++window.count > limit) {
      c.header('Retry-After', '60')
      throw new HttpError(429, 'Too many requests. Please wait a minute and try again.')
    }
    await next()
  }
}
