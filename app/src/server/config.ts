import path from 'node:path'
import { originFor } from '../shared/content'

export interface Config {
  /** WebAuthn relying party id: the bare domain the app is served on. */
  rpId: string
  rpName: string
  /** Exact origin of the web app, e.g. https://khmer.example.com (no trailing slash). */
  origin: string
  /** Every origin the apps are served from: ORIGIN (Khmer Daily) and its en. twin (English Daily, decisions/0007). */
  origins: string[]
  /** Sign-ups are open; this caps how many. Only a safety net: free disk is the real limit (disk.ts). */
  maxUsers: number
  dataDir: string
  /** The server's own daily snapshots, shown in /admin (default: DATA_DIR/../backups). */
  backupDir: string
  /** Whether this server has the nightly job that fills it. NIGHTLY_BACKUP=off (a staging copy): none is missed then. */
  nightlyBackup: boolean
  /** Accounts that can open /admin (ADMIN_USER_IDS, comma-separated user ids). */
  adminUserIds: ReadonlySet<string>
  /** ADMIN_TOKEN: /api/admin-link/<token> sets the admin cookie (decisions/0007). null = no admin link. */
  adminToken: string | null
  contentDir: string
  /** Built client to serve with an SPA fallback; null in dev (Vite serves it). */
  webDir: string | null
  /** Interface to listen on; undefined = all interfaces. */
  host: string | undefined
  port: number
  production: boolean
}

export class ConfigError extends Error {
  constructor(public problems: string[]) {
    super(`Invalid configuration:\n${problems.map((p) => `  - ${p}`).join('\n')}`)
  }
}

const isLocalhost = (host: string) => host === 'localhost' || host === '127.0.0.1' || host === '[::1]'

/** Reads and validates the environment; throws ConfigError listing every problem at once. */
export function loadConfig(env: Record<string, string | undefined>, cwd = process.cwd()): Config {
  const problems: string[] = []
  const get = (key: string) => env[key]?.trim() || undefined
  const production = get('NODE_ENV') === 'production'

  const rpId = get('RP_ID')
  if (!rpId) problems.push('RP_ID is required (the bare domain, e.g. khmer.example.com, or localhost in dev)')
  else if (/[/:\s]/.test(rpId)) problems.push(`RP_ID must be a bare domain without scheme, port or path (got "${rpId}")`)

  let origin = ''
  const rawOrigin = get('ORIGIN')
  if (!rawOrigin) problems.push('ORIGIN is required (e.g. https://khmer.example.com, or http://localhost:5173 in dev)')
  else {
    try {
      const url = new URL(rawOrigin)
      origin = url.origin
      if (url.protocol !== 'https:' && url.protocol !== 'http:') problems.push('ORIGIN must be an http(s) URL')
      if (url.pathname !== '/' || url.search || url.hash) problems.push('ORIGIN must not have a path, query or hash')
      if (rpId && url.hostname !== rpId && !url.hostname.endsWith(`.${rpId}`))
        problems.push(`ORIGIN's host (${url.hostname}) must equal RP_ID (${rpId}) or be a subdomain of it`)
      if (production && url.protocol !== 'https:' && !isLocalhost(url.hostname))
        problems.push('ORIGIN must use https in production (passkeys need a secure context)')
    } catch {
      problems.push(`ORIGIN is not a valid URL (got "${rawOrigin}")`)
    }
  }

  const maxUsers = Number(get('MAX_USERS') ?? 10_000)
  if (!Number.isInteger(maxUsers) || maxUsers < 1) problems.push(`MAX_USERS must be a whole number ≥ 1 (got "${get('MAX_USERS')}")`)

  const adminToken = get('ADMIN_TOKEN') ?? null
  if (adminToken && !/^[A-Za-z0-9_-]{32,}$/.test(adminToken)) problems.push('ADMIN_TOKEN must be at least 32 letters, digits, - or _')

  const port = Number(get('PORT') ?? 8787)
  if (!Number.isInteger(port) || port < 1 || port > 65535) problems.push(`PORT must be 1-65535 (got "${get('PORT')}")`)

  if (problems.length) throw new ConfigError(problems)

  const dataDir = path.resolve(cwd, get('DATA_DIR') ?? 'data')
  const adminUserIds = new Set((get('ADMIN_USER_IDS') ?? '').split(',').map((s) => s.trim()).filter(Boolean))

  return {
    rpId: rpId!,
    rpName: get('RP_NAME') ?? 'Khmer Daily',
    origin,
    origins: [origin, originFor('en', origin)],
    maxUsers,
    dataDir,
    backupDir: path.resolve(cwd, get('BACKUP_DIR') ?? path.join(dataDir, '..', 'backups')),
    nightlyBackup: get('NIGHTLY_BACKUP') !== 'off',
    adminUserIds,
    adminToken,
    contentDir: path.resolve(cwd, get('CONTENT_DIR') ?? 'content'),
    webDir: production ? path.resolve(cwd, get('WEB_DIR') ?? 'dist/web') : null,
    host: get('HOST'),
    port,
    production,
  }
}
