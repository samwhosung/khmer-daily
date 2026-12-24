import type { HttpBindings } from '@hono/node-server'
import type { Context } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import { z } from 'zod'
import { hasAdminCookie } from './adminLink'
import type { Config } from './config'

export interface SessionUser {
  id: string
  name: string
}

export type AppEnv = {
  /** Present under @hono/node-server; undefined when tests call app.request(). */
  Bindings: Partial<HttpBindings>
  Variables: { user: SessionUser | null }
}

/** Thrown anywhere in a handler; rendered as `{ error }`. */
export class HttpError extends Error {
  constructor(
    public status: ContentfulStatusCode,
    message: string,
  ) {
    super(message)
  }
}

export async function readJson<S extends z.ZodType>(c: Context<AppEnv>, schema: S): Promise<z.infer<S>> {
  const text = await c.req.text()
  let data: unknown
  try {
    data = text.trim() ? JSON.parse(text) : {}
  } catch {
    throw new HttpError(400, 'Invalid JSON')
  }
  const parsed = schema.safeParse(data)
  if (!parsed.success) throw new HttpError(400, `Invalid request: ${z.prettifyError(parsed.error)}`)
  return parsed.data
}

export function requireUser(c: Context<AppEnv>): SessionUser {
  const user = c.get('user')
  if (!user) throw new HttpError(401, 'Not signed in')
  return user
}

/** Admins: an account in ADMIN_USER_IDS, or a browser that opened the admin link. Everyone else gets a 404. */
export function requireAdmin(c: Context<AppEnv>, config: Config): void {
  const user = c.get('user')
  if (user && config.adminUserIds.has(user.id)) return
  if (hasAdminCookie(c, config)) return
  throw new HttpError(404, 'Not found')
}

/** Caddy replaces X-Forwarded-For with the real client address, so the last entry is trustworthy. */
export function clientIp(c: Context<AppEnv>): string {
  const xff = c.req.header('x-forwarded-for')
  if (xff) return xff.split(',').at(-1)!.trim()
  return c.env?.incoming?.socket.remoteAddress ?? 'unknown'
}
