// @vitest-environment node
// What the launch adds to the server: firsts, problems, health, what needs an answer, throwing out, and speed.
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it, vi } from 'vitest'
import type { AdminOverview, MarksReport, ProblemReport } from '../../src/shared/api'
import { loadConfig } from '../../src/server/config'
import { type Db, openDb } from '../../src/server/db'
import { CLEARED_FLAG_DAYS, housekeeping, MAX_CLEARED_FLAGS } from '../../src/server/housekeeping'
import { firstsNumbers, hardestNumbers, needsYou, paceNumbers, type State, usageNumbers } from '../../src/server/overview'
import { isCountedWeek } from '../../src/server/routes/marks'
import { MAX_PROBLEMS_PER_DAY } from '../../src/server/routes/problems'
import { Browser, setup, signUp } from './helpers'

const DAY = 86_400_000
const utc = (at: number) => new Date(at).toISOString().slice(0, 10)
/** The Monday n weeks ago, in UTC. */
const monday = (weeksAgo = 0, now = Date.now()) => utc(now - ((new Date(now).getUTCDay() + 6) % 7) * DAY - weeksAgo * 7 * DAY)

describe('POST /api/stats/marks', () => {
  const body = (over: Partial<MarksReport> = {}): MarksReport => ({ course: 'km', week: monday(), marks: ['opened'], ...over })
  const firsts = (db: Db) => Object.fromEntries((db.prepare('SELECT course, mark, value FROM firsts').all() as { course: string; mark: string; value: number }[]).map((r) => [`${r.course} ${r.mark}`, r.value]))

  it('adds firsts to the week they started, with the pace where that tells something', async () => {
    const { app, db } = setup()
    const b = new Browser(app)
    const post = async (over: Partial<MarksReport>) => expect((await b.fetch('POST', '/api/stats/marks', body(over))).status).toBe(204)
    await post({ marks: ['opened', 'deck'] })
    await post({ marks: ['opened'] })
    await post({ marks: ['answer', 'back'], pace: '6-10' })
    await post({ course: 'en', marks: ['installed'], pace: '6-10' })
    expect(firsts(db)).toEqual({ 'km opened': 2, 'km deck': 1, 'km answer': 1, 'km back': 1, 'km answer:6-10': 1, 'km back:6-10': 1, 'en installed': 1 })
  })

  it('takes what a newer app sends, and leaves out what it does not know', async () => {
    const { app, db } = setup()
    const res = await new Browser(app).fetch('POST', '/api/stats/marks', body({ marks: ['opened', 'shared'] as never, pace: 'many' as never }))
    expect(res.status).toBe(204)
    expect(firsts(db)).toEqual({ 'km opened': 1 })
  })

  it('counts Mondays of the last ten weeks only', async () => {
    const now = Date.parse('2026-12-23T12:00:00Z') // a Wednesday
    expect(isCountedWeek('2026-12-21', now)).toBe(true)
    expect(isCountedWeek('2026-10-19', now)).toBe(true)
    expect(isCountedWeek('2026-10-05', now)).toBe(false)
    expect(isCountedWeek('2026-12-22', now)).toBe(false)
    expect(isCountedWeek('2026-12-28', now)).toBe(false)
    expect(isCountedWeek('2026-12-28', Date.parse('2026-12-27T20:00:00Z'))).toBe(true) // Monday already in Phnom Penh
    expect(isCountedWeek('2026-13-41', now)).toBe(false)
    const { app, db } = setup()
    expect((await new Browser(app).fetch('POST', '/api/stats/marks', body({ week: '2001-01-01' }))).status).toBe(204)
    expect(firsts(db)).toEqual({})
  })

})

describe('POST /api/stats/problem', () => {
  const problem = (over: Partial<ProblemReport> = {}): ProblemReport => ({ course: 'km', kind: 'crash', message: 'TypeError: x is null @ index-ab.js:1:2', app: '1223-abc1234', phone: 'iPhone, Safari 18', ...over })
  const rows = (db: Db) => db.prepare('SELECT kind, message, phone, count FROM problems ORDER BY count DESC').all()

  it('counts the same problem in one row, cleans the text again, and takes a kind it does not know', async () => {
    const { app, db } = setup()
    const b = new Browser(app)
    for (let i = 0; i < 3; i++) expect((await b.fetch('POST', '/api/stats/problem', problem())).status).toBe(204)
    await b.fetch('POST', '/api/stats/problem', problem({ kind: 'melted' as never, message: 'failed for bopha@example.com at https://example.com/record/SECRETSECRET?x=1', phone: 'x<b>' }))
    const all = rows(db) as { kind: string; message: string; phone: string; count: number }[]
    expect(all[0]).toEqual({ kind: 'crash', message: 'TypeError: x is null @ index-ab.js:1:2', phone: 'iPhone, Safari 18', count: 3 })
    expect(all[1]).toMatchObject({ kind: 'crash', phone: 'xb', count: 1 })
    expect(all[1].message).not.toMatch(/bopha|SECRET/)
  })

  it('keeps MAX_PROBLEMS_PER_DAY different ones, and only counts the rest', async () => {
    const { app, db } = setup()
    for (let i = 0; i < MAX_PROBLEMS_PER_DAY + 10; i++) await new Browser(app, `198.18.2.${i}`).fetch('POST', '/api/stats/problem', problem({ message: `made up ${'abcdefghijklmnopqrstuvwxyz'[i % 26]}${'abcdefghijklmnopqrstuvwxyz'[(i / 26) | 0]}` }))
    expect(rows(db)).toHaveLength(MAX_PROBLEMS_PER_DAY + 1)
    expect(rows(db)[0]).toMatchObject({ message: '(more kinds than fit in a day)', count: 10 })
  })

  it('counts the server’s own errors too, without what was in the address', async () => {
    const { app, db } = setup()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    db.exec('DROP TABLE recorders')
    expect((await new Browser(app).fetch('GET', `/api/rec/${'secret'.padEnd(32, '0')}`)).status).toBe(500)
    expect(rows(db)).toEqual([expect.objectContaining({ kind: 'server', count: 1 })])
    expect(JSON.stringify(rows(db))).not.toContain('secret')
  })
})

describe('GET /api/health', () => {
  const nightly = (dir: string, hoursAgo: number, name = 'khmer-daily-20261222.sqlite.gz') => {
    const file = path.join(dir, name)
    writeFileSync(file, 'x')
    utimesSync(file, new Date(Date.now() - hoursAgo * 3_600_000), new Date(Date.now() - hoursAgo * 3_600_000))
  }
  const ask = async (app: Parameters<typeof signUp>[0]) => {
    const res = await new Browser(app).fetch('GET', '/api/health')
    return [res.status, await res.text()]
  }

  it('is ok with a fresh nightly backup, room on the disk and a database that takes writes', async () => {
    const { app, config } = setup()
    nightly(config.backupDir, 20)
    expect(await ask(app)).toEqual([200, 'ok'])
  })

  it('says backup when the last nightly one is older than 48 hours, whatever a deploy saved since', async () => {
    const { app, config } = setup()
    nightly(config.backupDir, 49)
    nightly(config.backupDir, 1, 'predeploy-20261223.sqlite')
    expect(await ask(app)).toEqual([503, 'backup'])
  })

  it('expects no nightly backup where none is set up (a staging copy), and misses it everywhere else', async () => {
    expect(await ask(setup().app)).toEqual([503, 'backup'])
    expect(await ask(setup({ nightlyBackup: false }).app)).toEqual([200, 'ok'])
    const env = { RP_ID: 'a.example.com', ORIGIN: 'https://a.example.com' }
    expect(loadConfig(env).nightlyBackup).toBe(true)
    expect(loadConfig({ ...env, NIGHTLY_BACKUP: 'off' }).nightlyBackup).toBe(false)
  })

  it('says database when it cannot be written', async () => {
    const { app, db, config } = setup()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    nightly(config.backupDir, 1)
    db.exec('PRAGMA query_only = 1')
    expect(await ask(app)).toEqual([503, 'database'])
  })
})

describe('what needs the maintainer', () => {
  const fine: State = { now: 100 * DAY, troubles: [], lastBackup: 99.5 * DAY, diskFreeBytes: 9e9, accounts: { total: 30, maxUsers: 100, refused7: 0 }, openFlags: 40, maxOpenFlags: 5000, flagsLastDay: 12, maxFlagsPerDay: 500, problems: [{ kind: 'sound', message: 'x', count: 4 }] }

  it('is nothing on a normal day', () => expect(needsYou(fine)).toEqual([]))

  it('is one line each for what he can do something about', () => {
    const lines = needsYou({
      ...fine,
      troubles: ['database', 'backup', 'disk'],
      lastBackup: 96 * DAY,
      diskFreeBytes: 300 * 1024 * 1024,
      accounts: { total: 100, maxUsers: 100, refused7: 7 },
      openFlags: 4200,
      flagsLastDay: 500,
      problems: [{ kind: 'server', message: 'x', count: 1 }, { kind: 'crash', message: 'y', count: 31 }],
    })
    expect(lines).toHaveLength(8)
    expect(lines.join('\n')).toMatch(/300 MB[\s\S]*nobody can make an account[\s\S]*4 days old[\s\S]*100 of 100\), and 7 sign-ups[\s\S]*4200 of 5000[\s\S]*had an error[\s\S]*31 times/)
  })

  it('warns before the accounts run out', () => expect(needsYou({ ...fine, accounts: { total: 91, maxUsers: 100, refused7: 0 } })[0]).toMatch(/91 of 100/))
})

describe('numbers in small groups', () => {
  const now = Date.parse('2026-12-23T12:00:00Z')
  const withFirsts = (rows: [week: string, mark: string, value: number][]) => {
    const db = openDb(':memory:')
    for (const r of rows) db.prepare(`INSERT INTO firsts (week, course, mark, value) VALUES (?, 'km', ?, ?)`).run(...r)
    return db
  }

  it('hides a starting week with fewer than five people', () => {
    const db = withFirsts([['2026-12-21', 'opened', 4], ['2026-12-14', 'opened', 50], ['2026-12-14', 'answer', 30]])
    expect(firstsNumbers(db, now)).toEqual({ km: [{ week: '2026-12-14', marks: { opened: 50, answer: 30 } }], en: [] })
  })

  it('compares paces only over weeks old enough to tell, and hides a pace fewer than five chose', () => {
    const db = withFirsts([
      ['2026-12-21', 'answer:6-10', 10], // this week: too young for anything
      ['2026-12-14', 'answer:6-10', 20], ['2026-12-14', 'back:6-10', 8], ['2026-12-14', 'week:6-10', 2],
      ['2026-12-07', 'answer:6-10', 20], ['2026-12-07', 'back:6-10', 12], ['2026-12-07', 'week:6-10', 5],
      ['2026-12-07', 'answer:16+', 4],
    ])
    expect(paceNumbers(db, now).km).toEqual([{ pace: '6-10', answered: 50, back: { n: 20, of: 40 }, week: { n: 5, of: 20 }, month: { n: 0, of: 0 } }])
  })

  it('a week counts once the chance of its last starters is over, to the day', () => {
    // Someone from the Sunday (Dec 6) can count as "week later" from the 13th, as "month later" from January 5.
    const db = withFirsts([['2026-11-30', 'answer:6-10', 10]])
    const of = (day: string, mark: 'back' | 'week' | 'month') => paceNumbers(db, Date.parse(day)).km[0][mark].of
    expect([of('2026-12-07', 'back'), of('2026-12-08', 'back')]).toEqual([0, 10])
    expect([of('2026-12-13', 'week'), of('2026-12-14', 'week')]).toEqual([0, 10])
    expect([of('2027-01-05', 'month'), of('2027-01-06', 'month')]).toEqual([0, 10])
  })

  it('reads older days without per-app numbers: one app alone has the totals, otherwise only its phones are known', () => {
    const db = openDb(':memory:')
    const add = (day: string, m: Record<string, number>) => Object.entries(m).forEach(([k, v]) => db.prepare('INSERT INTO usage_days VALUES (?, ?, ?)').run(day, k, v))
    add('2026-12-20', { devices: 2, reviews: 50, 'course:km': 2 })
    add('2026-12-21', { devices: 3, reviews: 70, 'course:km': 2, 'course:en': 1 })
    add('2026-12-22', { devices: 3, reviews: 70, 'reviews:km': 60, 'reviews:en': 10, 'course:km': 2, 'course:en': 1, signups_refused: 3 })
    const u = usageNumbers(db, now)
    expect(u.usageByApp.km.map((d) => [d.devices, d.reviews])).toEqual([[2, 50], [2, 0], [2, 60]])
    expect(u.usageByApp.en.map((d) => [d.devices, d.reviews])).toEqual([[1, 0], [1, 10]])
  })

  it('asks 30 answers of a card once ten cards have them, per app', () => {
    const db = openDb(':memory:')
    const add = db.prepare(`INSERT INTO card_months VALUES ('2026-12', ?, ?, ?)`)
    for (let i = 0; i < 10; i++) add.run(`a${i}:say`, 40, 10 + i)
    add.run('one-bad-day:say', 9, 9)
    add.run('en-hi:say', 9, 3)
    const { hardest, hardestMin } = hardestNumbers(db, now)
    expect(hardestMin).toEqual({ km: 30, en: 8 })
    expect(hardest.map((h) => h.cardId)).not.toContain('one-bad-day:say')
    expect(hardest.map((h) => h.cardId)).toContain('en-hi:say')
    expect(hardest[0].cardId).toBe('a9:say')
  })
})

describe('database', () => {
  it('housekeeping throws out old problems and long-cleared flags, never an open one', () => {
    const db = openDb(':memory:')
    const now = Date.now()
    const flag = db.prepare(`INSERT INTO flags (id, note_id, kind, created_at, cleared_at) VALUES (?, 'n', 'wrong', 1, ?)`)
    flag.run('open', null)
    flag.run('long-gone', now - (CLEARED_FLAG_DAYS + 1) * DAY)
    db.exec('BEGIN')
    for (let i = 0; i < MAX_CLEARED_FLAGS + 5; i++) flag.run(`c${i}`, now - i)
    db.exec('COMMIT')
    const problem = db.prepare(`INSERT INTO problems VALUES (?, 'km', 'a', 'crash', 'm', '', 1)`)
    problem.run(utc(now))
    problem.run(utc(now - 61 * DAY))
    housekeeping(db, now)
    expect(db.prepare('SELECT COUNT(*) AS n FROM problems').get()).toEqual({ n: 1 })
    expect(db.prepare('SELECT COUNT(*) AS n FROM flags').get()).toEqual({ n: MAX_CLEARED_FLAGS + 1 })
    expect(db.prepare(`SELECT id FROM flags WHERE id IN ('open', 'long-gone', 'c0', 'c${MAX_CLEARED_FLAGS + 1}') ORDER BY id`).all()).toEqual([{ id: 'c0' }, { id: 'open' }])
  })

  it('the migration keeps every flag and answer, and notes the days accounts studied on', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'kd-migrate-'))
    const file = path.join(dir, 'db.sqlite')
    try {
      openDb(file).close()
      // Back to how it was before: what migrations 8 to 10 added taken out again.
      const old = new DatabaseSync(file)
      old.exec(`DROP TABLE checks; DROP TABLE firsts; DROP TABLE problems; DROP TABLE account_days; DROP TABLE health; DROP INDEX flags_open;
                ALTER TABLE flags DROP COLUMN cleared_at; ALTER TABLE flags DROP COLUMN phone;
                ALTER TABLE recorders DROP COLUMN consent; ALTER TABLE recorders DROP COLUMN consent_at;
                ALTER TABLE flags DROP COLUMN shown; ALTER TABLE recorders DROP COLUMN open; ALTER TABLE recorders DROP COLUMN thanks; PRAGMA user_version = 7`)
      old.exec(`INSERT INTO users (id, name, created_at) VALUES ('u1', 'A', 1)`)
      const ev = old.prepare(`INSERT INTO events (user_id, seq, id, card_id, kind, rating, at, device_id, received_at) VALUES ('u1', ?, ?, 'a:say', 'review', 3, ?, 'd', 1)`)
      const now = Date.now()
      ;[now - 1000, now - 2000, now - 3 * DAY, now - 100 * DAY].forEach((at, i) => ev.run(i + 1, `event-${i}`, at))
      old.exec(`INSERT INTO flags (id, note_id, kind, created_at) VALUES ('f1', 'n', 'wrong', 1)`)
      old.exec(`INSERT INTO recorders (id, token, name, voice, created_at) VALUES ('r1', 't', 'Srey', 'f', 1)`)
      old.close()
      const db = openDb(file)
      expect(db.prepare('SELECT COUNT(*) AS n FROM events').get()).toEqual({ n: 4 })
      expect(db.prepare('SELECT id, cleared_at FROM flags').all()).toEqual([{ id: 'f1', cleared_at: null }])
      expect(db.prepare('SELECT id, name, consent FROM recorders').all()).toEqual([{ id: 'r1', name: 'Srey', consent: null }])
      expect(new Set((db.prepare('SELECT day FROM account_days').all() as { day: string }[]).map((r) => r.day))).toEqual(new Set([utc(now - 1000), utc(now - 2000), utc(now - 3 * DAY)]))
      db.close()
    } finally {
      rmSync(dir, { recursive: true })
    }
  })
})

describe('overview with a lot in the database', () => {
  it('answers fast with 300,000 answers, 5,000 messages and a full deck of tallies', async () => {
    const adminUserIds = new Set<string>()
    const { app, db } = setup({ adminUserIds, maxUsers: 500 })
    const sam = await signUp(app, 'Sam')
    adminUserIds.add(sam.me.id)
    db.exec('BEGIN')
    db.exec(`WITH RECURSIVE i(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM i WHERE n < 300) INSERT INTO users (id, name, created_at) SELECT 'u' || n, 'P', 1 FROM i`)
    db.exec(`WITH RECURSIVE i(n) AS (SELECT 0 UNION ALL SELECT n + 1 FROM i WHERE n < 299999)
             INSERT INTO events (user_id, seq, id, card_id, kind, rating, at, device_id, received_at)
             SELECT 'u' || (n % 300 + 1), n, 'event-' || n, 'c' || (n % 5000) || ':say', 'review', 3, ${Date.now()} - (n % 40) * ${DAY}, 'd', 1 FROM i`)
    db.exec(`INSERT INTO account_days SELECT DISTINCT strftime('%Y-%m-%d', at / 1000, 'unixepoch'), user_id FROM events`)
    db.exec(`WITH RECURSIVE i(n) AS (SELECT 0 UNION ALL SELECT n + 1 FROM i WHERE n < 19999) INSERT INTO card_months SELECT CASE n % 4 WHEN 0 THEN '${utc(Date.now()).slice(0, 7)}' ELSE '2025-0' || (n % 4) END, 'c' || n || ':say', 50, n % 50 FROM i`)
    db.exec(`WITH RECURSIVE i(n) AS (SELECT 0 UNION ALL SELECT n + 1 FROM i WHERE n < 4999) INSERT INTO flags (id, note_id, kind, text, device_id, created_at) SELECT 'f' || n, 'n' || (n % 900), 'wrong', 'x', 'd' || (n % 700), n FROM i`)
    db.exec('COMMIT')
    await sam.browser.fetch('GET', '/api/admin/overview')
    const t = performance.now()
    const { body } = await sam.browser.json<AdminOverview>('GET', '/api/admin/overview')
    const ms = performance.now() - t
    console.log(`overview: ${ms.toFixed(1)} ms`)
    expect(body.accounts).toMatchObject({ active1: expect.any(Number), active30: 300 })
    expect(body.hardest).toHaveLength(20)
    // Measured around 30 ms; reading every answer took seconds on a small server.
    if (!process.env.CI) expect(ms).toBeLessThan(400)
  }, 60_000)
})
