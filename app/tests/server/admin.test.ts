// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AdminFlag, AdminOverview, FlagsCleared, Me } from '../../src/shared/api'
import { Browser, setup, signUp } from './helpers'

/** A server whose admin is the first account signed up. */
async function withAdmin() {
  const adminUserIds = new Set<string>()
  const ctx = setup({ adminUserIds })
  const admin = await signUp(ctx.app, 'Sam')
  adminUserIds.add(admin.me.id)
  return { ...ctx, admin: admin.browser, adminId: admin.me.id }
}

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)

describe('/api/admin', () => {
  it('is invisible (404) without a session and to accounts that are not admins', async () => {
    const { app } = await withAdmin()
    const other = await signUp(app, 'Friend')
    for (const url of ['/api/admin/overview', '/api/admin/flags']) {
      expect((await new Browser(app).fetch('GET', url)).status).toBe(404)
      expect((await other.browser.fetch('GET', url)).status).toBe(404)
    }
    expect((await other.browser.fetch('POST', '/api/admin/flags/clear', { ids: ['x'] })).status).toBe(404)
    expect((await other.browser.json<Me>('GET', '/api/me')).body.isAdmin).toBeUndefined()
  })

  it('marks the admin in /api/me', async () => {
    const { admin } = await withAdmin()
    expect((await admin.json<Me>('GET', '/api/me')).body.isAdmin).toBe(true)
  })

  it('overview: accounts, account activity, anonymous usage, breakdown, hardest cards, deck and system', async () => {
    const { app, db, admin, config } = await withAdmin()
    const friend = await signUp(app, 'Friend')
    const now = Date.now()
    const ev = (at: number, cardId = 'hello:listen') => ({ id: randomUUID(), cardId, kind: 'review', rating: 3, at, deviceId: 'd' })
    await admin.fetch('POST', '/api/sync', { since: 0, events: [ev(now - 1000), ev(now - 2000)] })
    await friend.browser.fetch('POST', '/api/sync', { since: 0, events: [ev(now - 10 * 86_400_000)] })

    // Reports only count cards that are in a deck.
    writeFileSync(path.join(config.contentDir, 'deck.json'), JSON.stringify({ version: 'deck123', generatedAt: '2026-10-25', notes: [{ id: 'hard', pos: 0, dir: 'L' }, { id: 'easy', pos: 1, dir: 'L' }, { id: 'rare', pos: 2, dir: 'L' }] }))
    const report = (over = {}) => ({
      day: daysAgo(1), reviews: 30, newCards: 10, minutes: 7, repeats: 20, repeatPasses: 15,
      cards: [{ id: 'hard:listen', answers: 10, fails: 7 }, { id: 'easy:listen', answers: 10, fails: 1 }, { id: 'rare:listen', answers: 2, fails: 2 }],
      course: 'km', level: 1, app: 'v1', standalone: true, account: false, ...over,
    })
    await new Browser(app, '192.0.2.1').fetch('POST', '/api/stats/daily', { reports: [report()] })
    await new Browser(app, '192.0.2.2').fetch('POST', '/api/stats/daily', { reports: [report({ level: 0, app: 'v2', account: true, standalone: false })] })

    writeFileSync(path.join(config.backupDir, 'khmer-daily-20261024.sqlite'), 'x'.repeat(10))
    writeFileSync(path.join(config.backupDir, 'khmer-daily-20261025.sqlite.gz'), 'x'.repeat(5))
    writeFileSync(path.join(config.backupDir, 'khmer-daily-20261026.sqlite.part'), 'x') // still being written
    db.prepare(`INSERT INTO flags (id, note_id, kind, created_at) VALUES ('f1', 'hello', 'wrong', 1)`).run()

    const { status, body } = await admin.json<AdminOverview>('GET', '/api/admin/overview')
    expect(status).toBe(200)
    expect(body.accounts).toEqual({ total: 2, maxUsers: 25, newLast30: 2, active1: 1, active7: 1, active30: 2, refused7: 0 })
    expect(body.accountDays.at(-1)).toEqual({ day: daysAgo(0), users: 1 })
    expect(body.usage).toEqual([
      { day: daysAgo(1), devices: 2, reviews: 60, newCards: 20, minutes: 14, repeats: 40, repeatPasses: 30, accounts: 1, standalone: 1, practiceAnswers: 0, practicePasses: 0, practiceNew: 0 },
    ])
    expect(body.usageByApp).toEqual({ km: body.usage, en: [] })
    expect(body.breakdown).toEqual({ levels: { 'km:0': 1, 'km:1': 1 }, courses: { km: 2 }, apps: { v1: 1, v2: 1 }, paces: {}, paceMinutes: {} })
    // Enough answers only (rare:listen has 4), hardest first.
    expect(body.hardest).toEqual([
      { cardId: 'hard:listen', answers: 20, fails: 14 },
      { cardId: 'easy:listen', answers: 20, fails: 2 },
    ])
    expect(body.flags).toEqual({ open: 1 })
    expect(body.hardestMin).toEqual({ km: 8, en: 8 })
    expect(body.decks).toEqual([{ file: 'deck.json', version: 'deck123', notes: 3, generatedAt: '2026-10-25' }])
    expect(body.deck).toEqual(body.decks[0]) // the page from before Christmas 2026 reads this one
    expect(body.system.backups.map((b) => [b.name, b.bytes]).sort()).toEqual([['khmer-daily-20261024.sqlite', 10], ['khmer-daily-20261025.sqlite.gz', 5]])
    expect(body.system.uptimeSec).toBeGreaterThanOrEqual(0)
  })

  it('lists flags newest first with anonymous device numbers, and clears the handled ones', async () => {
    const { db, admin } = await withAdmin()
    const ins = db.prepare(`INSERT INTO flags (id, note_id, kind, text, device_id, created_at) VALUES (?, ?, 'wrong', ?, ?, ?)`)
    ins.run('f1', 'hello', 'tone', 'dev-a', 1)
    ins.run('f2', 'n20', null, 'dev-b', 2)
    ins.run('f3', 'n30', null, 'dev-a', 3)
    const list = await admin.json<AdminFlag[]>('GET', '/api/admin/flags')
    expect(list.body.map((f) => [f.id, f.device])).toEqual([['f3', 1], ['f2', 2], ['f1', 1]])
    expect(JSON.stringify(list.body)).not.toContain('dev-a')

    const cleared = await admin.json('POST', '/api/admin/flags/clear', { ids: ['f1', 'f3', 'nope'] })
    expect(cleared.body).toEqual({ cleared: 2, at: expect.any(Number) })
    expect((await admin.json<AdminFlag[]>('GET', '/api/admin/flags')).body.map((f) => f.id)).toEqual(['f2'])
    expect(db.prepare('SELECT COUNT(*) AS n FROM flags').get()).toEqual({ n: 3 }) // kept for a while
    expect((await admin.json('POST', '/api/admin/flags/clear', { ids: ["bad id;"] })).status).toBe(400)
  })
})

describe('clearing flags', () => {
  type Row = [id: string, device: string | null, at: number]
  const seed = async (rows: Row[]) => {
    const s = await withAdmin()
    const ins = s.db.prepare(`INSERT INTO flags (id, note_id, kind, device_id, created_at) VALUES (?, 'hello', 'wrong', ?, ?)`)
    for (const r of rows) ins.run(...r)
    const ids = async () => (await s.admin.json<AdminFlag[]>('GET', '/api/admin/flags')).body.map((f) => f.id)
    return { ...s, ids }
  }

  it('is undone one tap at a time, even when two taps come in the same millisecond', async () => {
    const { admin, ids } = await seed([['f1', 'a', 1], ['f2', 'a', 2], ['f3', 'b', 3]])
    const [one, two] = await Promise.all([
      admin.json<FlagsCleared>('POST', '/api/admin/flags/clear', { ids: ['f1'] }),
      admin.json<FlagsCleared>('POST', '/api/admin/flags/clear', { ids: ['f2'] }),
    ])
    expect(one.body.at).not.toBe(two.body.at)
    expect(await ids()).toEqual(['f3'])
    expect((await admin.json('POST', '/api/admin/flags/restore', { at: one.body.at })).body).toEqual({ restored: 1 })
    expect(await ids()).toEqual(['f3', 'f1'])
  })

  it('takes everything from one phone at once, and never treats phones that gave no id as one', async () => {
    const { admin, ids } = await seed([['f1', 'flood', 1], ['f2', 'b', 2], ['f3', 'flood', 3], ['f4', null, 4], ['f5', null, 5]])
    const list = (await admin.json<AdminFlag[]>('GET', '/api/admin/flags')).body
    expect(list.map((f) => [f.id, f.device, f.fromDevice])).toEqual([['f5', 1, 1], ['f4', 2, 1], ['f3', 3, 2], ['f2', 4, 1], ['f1', 3, 2]])
    expect((await admin.json<FlagsCleared>('POST', '/api/admin/flags/clear', { sameDevice: 'f1' })).body.cleared).toBe(2)
    expect((await admin.json<FlagsCleared>('POST', '/api/admin/flags/clear', { sameDevice: 'f4' })).body.cleared).toBe(1)
    expect(await ids()).toEqual(['f5', 'f2'])
  })

  it('lists 1,000 at a time; `before` continues, also between flags of the same moment', async () => {
    const { admin } = await seed(Array.from({ length: 1003 }, (_, i): Row => [`f${String(i).padStart(4, '0')}`, 'a', 7]))
    const first = (await admin.json<AdminFlag[]>('GET', '/api/admin/flags')).body
    expect([first.length, first[0].id, first.at(-1)!.id]).toEqual([1000, 'f1002', 'f0003'])
    const rest = (await admin.json<AdminFlag[]>('GET', '/api/admin/flags?before=f0003')).body
    expect(rest.map((f) => f.id)).toEqual(['f0002', 'f0001', 'f0000'])
    expect(rest[0].fromDevice).toBe(1003)
  })

  it('needs ids or a flag of the phone', async () => {
    const { admin } = await seed([])
    expect((await admin.json('POST', '/api/admin/flags/clear', {})).status).toBe(400)
  })
})

describe('admin link (/api/admin-link/<token>)', () => {
  const TOKEN = 'k'.repeat(40)
  const cookieFrom = (res: Response) => res.headers.get('set-cookie')?.match(/kd_admin=([^;]*)/)?.[1]

  it('the right token sets a long-lived httpOnly cookie (not the token) and opens /admin without an account', async () => {
    const { app } = setup({ adminToken: TOKEN })
    const res = await new Browser(app).fetch('GET', `/api/admin-link/${TOKEN}`)
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('/admin')
    const set = res.headers.get('set-cookie')!
    expect(set).toMatch(/HttpOnly/i)
    expect(set).toMatch(/Max-Age=31536000/)
    const value = cookieFrom(res)!
    expect(value).not.toContain(TOKEN)

    const browser = new Browser(app)
    browser.cookie = `kd_admin=${value}`
    expect((await browser.fetch('GET', '/api/admin/overview')).status).toBe(200)
    expect((await browser.fetch('POST', '/api/admin/flags/clear', { ids: [] })).status).not.toBe(404)
  })

  it('a wrong token, a forged cookie, or no token configured: plain 404s', async () => {
    const { app } = setup({ adminToken: TOKEN })
    expect((await new Browser(app).fetch('GET', `/api/admin-link/${'x'.repeat(40)}`)).status).toBe(404)
    const forged = new Browser(app)
    forged.cookie = `kd_admin=${TOKEN}`
    expect((await forged.fetch('GET', '/api/admin/overview')).status).toBe(404)

    const off = setup()
    expect((await new Browser(off.app).fetch('GET', `/api/admin-link/${TOKEN}`)).status).toBe(404)
  })

  it('changing the token signs the old cookie out', async () => {
    const first = setup({ adminToken: TOKEN })
    const value = cookieFrom(await new Browser(first.app).fetch('GET', `/api/admin-link/${TOKEN}`))!
    const rotated = setup({ adminToken: 'z'.repeat(40) })
    const browser = new Browser(rotated.app)
    browser.cookie = `kd_admin=${value}`
    expect((await browser.fetch('GET', '/api/admin/overview')).status).toBe(404)
  })
})
