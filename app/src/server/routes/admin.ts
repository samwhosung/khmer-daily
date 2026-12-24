import { statSync } from 'node:fs'
import path from 'node:path'
import { Hono } from 'hono'
import { z } from 'zod'
import type { AdminFlag, AdminOverview, FlagKind, FlagsCleared } from '../../shared/api'
import type { AppDeps } from '../app'
import { DB_FILE, tx } from '../db'
import { allDecks } from '../decks'
import { diskSpace } from '../disk'
import { backups, lastNightly, troubles } from '../health'
import { type AppEnv, readJson, requireAdmin } from '../http'
import { accountNumbers, firstsNumbers, hardestNumbers, needsYou, paceNumbers, problemNumbers, problemsSinceYesterday, refusedSignups, usageNumbers } from '../overview'
import { userCount } from '../users'
import { flagsLastDay, MAX_FLAGS_PER_DAY, MAX_OPEN_FLAGS, openFlags } from './flags'

const DAY_MS = 86_400_000
/** Flags per request; `before` gets the older ones. */
const FLAG_PAGE = 1000

const flagId = z.string().regex(/^[\w-]{1,64}$/)

function fileBytes(file: string): number {
  try {
    return statSync(file).size
  } catch {
    return 0
  }
}

/** /api/admin/*: the dashboard of whoever runs the server. Every route 404s for anyone but an admin account or the admin link's cookie. */
export function adminRoutes({ db, config }: AppDeps) {
  const r = new Hono<AppEnv>()
  r.use('/admin/*', async (c, next) => {
    requireAdmin(c, config)
    await next()
  })

  r.get('/admin/overview', async (c) => {
    const now = Date.now()
    const dbFile = path.join(config.dataDir, DB_FILE)
    const space = diskSpace(config.dataDir)
    const copies = backups(config.backupDir)
    const { accountDays, ...active } = accountNumbers(db, now)
    const accounts = {
      total: userCount(db),
      maxUsers: config.maxUsers,
      newLast30: (db.prepare('SELECT COUNT(*) AS n FROM users WHERE created_at >= ?').get(now - 30 * DAY_MS) as { n: number }).n,
      ...active,
      refused7: refusedSignups(db, now),
    }
    const open = openFlags(db)
    const decks = await allDecks(config.contentDir)
    const body: AdminOverview = {
      generatedAt: now,
      needs: needsYou({
        now,
        troubles: troubles({ db, config }, now),
        lastBackup: lastNightly(copies)?.mtime ?? null,
        diskFreeBytes: space?.free ?? null,
        accounts,
        openFlags: open,
        maxOpenFlags: MAX_OPEN_FLAGS,
        flagsLastDay: flagsLastDay(db, now),
        maxFlagsPerDay: MAX_FLAGS_PER_DAY,
        problems: problemsSinceYesterday(db, now),
      }),
      accounts,
      accountDays,
      ...usageNumbers(db, now),
      firsts: firstsNumbers(db, now),
      paceFirsts: paceNumbers(db, now),
      ...hardestNumbers(db, now),
      problems: problemNumbers(db, now),
      flags: { open },
      decks,
      deck: decks[0],
      system: {
        dbBytes: fileBytes(dbFile) + fileBytes(`${dbFile}-wal`),
        diskFreeBytes: space?.free ?? null,
        diskTotalBytes: space?.total ?? null,
        backups: copies.slice(0, 6),
        uptimeSec: Math.round(process.uptime()),
        rssBytes: process.memoryUsage().rss,
        node: process.version,
      },
    }
    return c.json(body)
  })

  /** Open flags, newest first; `?before=<id>` the ones after that in the list. */
  r.get('/admin/flags', (c) => {
    // Numbers instead of ids: the same number is the same device, on every page of the list.
    const devices = new Map<string, { n: number; flags: number }>()
    for (const { device_id } of db.prepare('SELECT COALESCE(device_id, id) AS device_id FROM flags WHERE cleared_at IS NULL ORDER BY created_at DESC, id DESC').all() as { device_id: string }[]) {
      const d = devices.get(device_id)
      if (d) d.flags++
      else devices.set(device_id, { n: devices.size + 1, flags: 1 })
    }
    const before = c.req.query('before') ?? ''
    const rows = db
      .prepare(
        `SELECT id, note_id, kind, card_kind, text, suggestion, deck_version, shown, COALESCE(device_id, id) AS device_id, phone, user_id IS NOT NULL AS synced, created_at
         FROM flags WHERE cleared_at IS NULL
           AND (? = '' OR (created_at, id) < (SELECT created_at, id FROM flags WHERE id = ?))
         ORDER BY created_at DESC, id DESC LIMIT ?`,
      )
      .all(before, before, FLAG_PAGE) as {
      id: string
      note_id: string
      kind: FlagKind
      card_kind: string | null
      text: string | null
      suggestion: string | null
      deck_version: string | null
      shown: string | null
      device_id: string
      phone: string | null
      synced: number
      created_at: number
    }[]
    const flags: AdminFlag[] = rows.map((f) => ({
      id: f.id,
      noteId: f.note_id,
      kind: f.kind,
      cardKind: f.card_kind,
      text: f.text,
      suggestion: f.suggestion,
      deckVersion: f.deck_version,
      shown: f.shown,
      device: devices.get(f.device_id)!.n,
      fromDevice: devices.get(f.device_id)!.flags,
      phone: f.phone,
      synced: !!f.synced,
      createdAt: f.created_at,
    }))
    return c.json(flags)
  })

  let lastClear = 0
  /** Deal with flags by id, or with every open one from the device that sent `sameDevice`. Undo: restore with the same `at`. */
  r.post('/admin/flags/clear', async (c) => {
    const { ids, sameDevice } = await readJson(
      c,
      z.object({ ids: z.array(flagId).min(1).max(MAX_OPEN_FLAGS).optional(), sameDevice: flagId.optional() }).refine((b) => b.ids || b.sameDevice, 'ids or sameDevice'),
    )
    const at = (lastClear = Math.max(Date.now(), lastClear + 1)) // one moment per tap: it is what Undo asks for
    let cleared = 0
    if (sameDevice) {
      const res = db
        .prepare('UPDATE flags SET cleared_at = ? WHERE cleared_at IS NULL AND EXISTS (SELECT 1 FROM flags f WHERE f.id = ? AND COALESCE(f.device_id, f.id) = COALESCE(flags.device_id, flags.id))')
        .run(at, sameDevice)
      cleared = Number(res.changes)
    } else {
      const clear = db.prepare('UPDATE flags SET cleared_at = ? WHERE id = ? AND cleared_at IS NULL')
      cleared = tx(db, () => ids!.reduce((n, id) => n + Number(clear.run(at, id).changes), 0))
    }
    return c.json({ cleared, at } satisfies FlagsCleared)
  })

  r.post('/admin/flags/restore', async (c) => {
    const { at } = await readJson(c, z.object({ at: z.number().int().positive() }))
    const { changes } = db.prepare('UPDATE flags SET cleared_at = NULL WHERE cleared_at = ?').run(at)
    return c.json({ restored: Number(changes) })
  })

  return r
}
