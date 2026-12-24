import { readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { Hono } from 'hono'
import type { AppDeps } from './app'
import type { Db } from './db'
import { diskSpace, LOW_DISK } from './disk'
import type { AppEnv } from './http'

// Whether the server needs someone: for an uptime check that writes to whoever runs it when /api/health
// doesn't answer 200 (docs/self-hosting.md, "When something needs you"), and for the top of /admin.

export const BACKUP_MAX_AGE_MS = 48 * 3_600_000
/** Asked more often than this, it repeats its last answer: anyone can ask. */
const REPEAT_MS = 30_000

export type Trouble = 'database' | 'backup' | 'disk'
export interface Backup {
  name: string
  bytes: number
  mtime: number
}

/** Every copy of the database in the backup folder, newest first (gzipped ones too). */
export function backups(dir: string): Backup[] {
  try {
    return readdirSync(dir)
      .filter((n) => /\.sqlite(\.gz)?$/.test(n))
      .map((name) => {
        const s = statSync(path.join(dir, name))
        return { name, bytes: s.size, mtime: s.mtimeMs }
      })
      .sort((a, b) => b.mtime - a.mtime)
  } catch {
    return []
  }
}

/** The newest nightly copy. One saved before a deploy doesn't count: it would hide that the nightly ones stopped. */
export const lastNightly = (all: Backup[]): Backup | undefined => all.find((b) => b.name.startsWith('khmer-daily-'))

function canWrite(db: Db): boolean {
  try {
    db.prepare('INSERT INTO health (id, at) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET at = excluded.at').run(Date.now())
    return true
  } catch (err) {
    console.error('health: the database can’t be written', err)
    return false
  }
}

export function troubles({ db, config }: Pick<AppDeps, 'db' | 'config'>, now = Date.now()): Trouble[] {
  const nightly = lastNightly(backups(config.backupDir))
  const saved = !config.nightlyBackup || (nightly && now - nightly.mtime <= BACKUP_MAX_AGE_MS)
  const space = diskSpace(config.dataDir)
  return [
    ...(canWrite(db) ? [] : (['database'] as const)),
    ...(saved ? [] : (['backup'] as const)),
    ...(space && space.free < LOW_DISK ? (['disk'] as const) : []),
  ]
}

/** GET /api/health: `ok`, or 503 and what's wrong in one word. (/healthz only says the server runs: deploys wait for that.) */
export function healthRoutes(deps: AppDeps) {
  const r = new Hono<AppEnv>()
  let last: { at: number; trouble: Trouble | undefined } | null = null
  r.get('/health', (c) => {
    const now = Date.now()
    if (!last || now - last.at >= REPEAT_MS || now < last.at) last = { at: now, trouble: troubles(deps, now)[0] }
    c.header('Cache-Control', 'no-store')
    return last.trouble ? c.text(last.trouble, 503) : c.text('ok')
  })
  return r
}
