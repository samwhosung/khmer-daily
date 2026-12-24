// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { DailyReport } from '../../src/shared/api'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { MAX_APPS_PER_DAY, MAX_DEVICES_PER_DAY, MAX_REPORT_REQUESTS_PER_MINUTE } from '../../src/server/routes/stats'
import { Browser, setup, signUp } from './helpers'

/**
 * A server whose decks hold these notes, each with a listen and a say card, and `hello` also a
 * reply card (reports only count cards that are in a deck).
 */
function withDecks(km: string[], en: string[] = []) {
  const s = setup()
  const note = (id: string, pos: number) => ({ id, pos, dir: 'LS', ...(id === 'hello' && { practice: { reply: pos + 1.1 } }) })
  const write = (file: string, ids: string[]) =>
    writeFileSync(path.join(s.config.contentDir, file), JSON.stringify({ sayDelay: 15, notes: ids.map(note) }))
  write('deck.json', km)
  if (en.length) write('deck-en.json', en)
  return s
}

const today = () => new Date().toISOString().slice(0, 10)
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)

const report = (over: Partial<DailyReport> = {}): DailyReport => ({
  day: daysAgo(1),
  reviews: 40,
  newCards: 12,
  minutes: 9,
  repeats: 28,
  repeatPasses: 24,
  cards: [
    { id: 'hello:listen', answers: 2, fails: 1 },
    { id: 'n20:say', answers: 1, fails: 0 },
  ],
  course: 'km',
  level: 0,
  app: 'abc1234',
  standalone: true,
  account: false,
  ...over,
})

type Db = ReturnType<typeof setup>['db']
const metrics = (db: Db, day: string) =>
  Object.fromEntries((db.prepare('SELECT metric, value FROM usage_days WHERE day = ?').all(day) as { metric: string; value: number }[]).map((r) => [r.metric, r.value]))
const cards = (db: Db) => db.prepare('SELECT month, card_id, answers, fails FROM card_months ORDER BY card_id').all()

describe('POST /api/stats/daily', () => {
  it('folds reports into per-day counters and per-card tallies, needing no account', async () => {
    const { app, db } = withDecks(['hello', 'n20'])
    const b = new Browser(app)
    expect((await b.fetch('POST', '/api/stats/daily', { reports: [report()] })).status).toBe(204)
    expect((await b.fetch('POST', '/api/stats/daily', { reports: [report({ level: 2, standalone: false, account: true })] })).status).toBe(204)
    expect(metrics(db, daysAgo(1))).toEqual({
      devices: 2,
      reviews: 80,
      new: 24,
      minutes: 18,
      repeats: 56,
      repeat_passes: 48,
      'level:km:0': 1,
      'level:km:2': 1,
      'course:km': 2,
      'app:abc1234': 2,
      accounts: 1,
      standalone: 1,
      'reviews:km': 80,
      'new:km': 24,
      'minutes:km': 18,
      'repeats:km': 56,
      'repeat_passes:km': 48,
      'accounts:km': 1,
      'standalone:km': 1,
    })
    expect(cards(db)).toEqual([
      { month: daysAgo(1).slice(0, 7), card_id: 'hello:listen', answers: 4, fails: 2 },
      { month: daysAgo(1).slice(0, 7), card_id: 'n20:say', answers: 2, fails: 0 },
    ])
  })

  it('keeps nothing that identifies a device: no ids, no IPs, no raw reports', async () => {
    const { app, db } = setup()
    await new Browser(app, '198.51.100.7').fetch('POST', '/api/stats/daily', { reports: [report()] })
    const dump = JSON.stringify(
      (db.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all() as { name: string }[]).map((t) => db.prepare(`SELECT * FROM "${t.name}"`).all()),
    )
    expect(dump).not.toContain('198.51.100.7')
    expect((db.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE '%report%'`).all() as unknown[]).length).toBe(0)
  })

  it('takes several days at once but each day only once per batch, and ignores a session', async () => {
    const { app, db } = setup()
    const { browser } = await signUp(app)
    await browser.fetch('POST', '/api/stats/daily', { reports: [report({ day: daysAgo(2) }), report(), report()] })
    expect(metrics(db, daysAgo(2)).devices).toBe(1)
    expect(metrics(db, daysAgo(1)).devices).toBe(1)
    expect(metrics(db, daysAgo(1)).accounts).toBeUndefined()
  })

  it('drops days outside the window but still answers 204, so a wrong clock never retries forever', async () => {
    const { app, db } = setup()
    const res = await new Browser(app).fetch('POST', '/api/stats/daily', { reports: [report({ day: '2001-01-01' }), report({ day: daysAgo(30) })] })
    expect(res.status).toBe(204)
    expect(db.prepare('SELECT COUNT(*) AS n FROM usage_days').get()).toEqual({ n: 0 })
    expect((await new Browser(app).fetch('POST', '/api/stats/daily', { reports: [report({ day: today() })] })).status).toBe(204)
    expect(metrics(db, today()).devices).toBe(1)
  })

  it('rejects malformed or inconsistent reports', async () => {
    const { app } = setup()
    const post = (body: unknown) => new Browser(app).fetch('POST', '/api/stats/daily', body)
    expect((await post({ reports: [report({ reviews: -1 })] })).status).toBe(400)
    expect((await post({ reports: [report({ repeatPasses: 99, repeats: 1 })] })).status).toBe(400)
    expect((await post({ reports: [report({ cards: [{ id: 'hello:listen', answers: 1, fails: 2 }] })] })).status).toBe(400)
    expect((await post({ reports: [report({ cards: [{ id: "x'; DROP TABLE flags;--", answers: 1, fails: 0 }] })] })).status).toBe(400)
    expect((await post({ reports: [report({ course: 'Khmer!' })] })).status).toBe(400)
    expect((await post({ reports: Array.from({ length: 8 }, (_, i) => report({ day: daysAgo(i) })) })).status).toBe(400)
    expect((await post({ reports: [report({ cards: Array.from({ length: 401 }, (_, i) => ({ id: `c${i}:listen`, answers: 1, fails: 0 })) })] })).status).toBe(400)
  })

  it('needs the same-origin JSON request every mutating call needs (CSRF guard)', async () => {
    const { app } = setup()
    const res = await new Browser(app).fetch('POST', '/api/stats/daily', { reports: [report()] }, { origin: 'https://evil.example' })
    expect(res.status).toBe(403)
  })

  it('stops counting a day at MAX_DEVICES_PER_DAY', async () => {
    const { app, db } = setup()
    db.prepare(`INSERT INTO usage_days (day, metric, value) VALUES (?, 'devices', ?)`).run(daysAgo(1), MAX_DEVICES_PER_DAY)
    await new Browser(app).fetch('POST', '/api/stats/daily', { reports: [report()] })
    expect(metrics(db, daysAgo(1))).toEqual({ devices: MAX_DEVICES_PER_DAY })
  })

  it('is rate limited per IP', async () => {
    const { app } = setup()
    const b = new Browser(app, '192.0.2.50')
    let last = 0
    for (let i = 0; i < 61; i++) last = (await b.fetch('POST', '/api/stats/daily', { reports: [] })).status
    expect(last).toBe(429)
  })

  it('counts practice cards (decisions/0009) apart, and only cards a deck has', async () => {
    const { app, db } = withDecks(['hello', 'n20'])
    const cards3 = [
      { id: 'hello:reply', answers: 2, fails: 1 },
      // n20 has no reply card, and no deck has a 'zzz' kind: both dropped, the report still taken.
      { id: 'n20:reply', answers: 1, fails: 0 },
      { id: 'hello:zzz', answers: 1, fails: 0 },
    ]
    const res = await new Browser(app).fetch('POST', '/api/stats/daily', { reports: [report({ cards: cards3, practice: { answers: 4, passes: 3, new: 1 } })] })
    expect(res.status).toBe(204)
    expect(cards(db)).toEqual([{ month: daysAgo(1).slice(0, 7), card_id: 'hello:reply', answers: 2, fails: 1 }])
    expect(metrics(db, daysAgo(1))).toMatchObject({ practice_answers: 4, practice_passes: 3, practice_new: 1, reviews: 40 })
    // Today's apps send them in their own list, which older servers strip; this one tallies it the same way.
    const own = await new Browser(app, '198.51.100.10').fetch('POST', '/api/stats/daily', {
      reports: [report({ cards: [], practiceCards: [{ id: 'hello:reply', answers: 1, fails: 1 }, { id: 'n20:reply', answers: 1, fails: 0 }] })],
    })
    expect(own.status).toBe(204)
    expect(cards(db)).toEqual([{ month: daysAgo(1).slice(0, 7), card_id: 'hello:reply', answers: 3, fails: 2 }])
    const bad = await new Browser(app, '198.51.100.9').fetch('POST', '/api/stats/daily', { reports: [report({ practice: { answers: 1, passes: 2, new: 0 } })] })
    expect(bad.status).toBe(400)
  })

  it('counts the pace, and the time at it per app; what a newer app calls something new is left out', async () => {
    const { app, db } = setup()
    const b = new Browser(app)
    expect((await b.fetch('POST', '/api/stats/daily', { reports: [report({ pace: '6-10' })] })).status).toBe(204)
    expect((await b.fetch('POST', '/api/stats/daily', { reports: [report({ course: 'en', pace: '99' as never, used: ['pictures'] } as never)] })).status).toBe(204)
    const m = metrics(db, daysAgo(1))
    expect(m).toMatchObject({ 'pace:km:6-10': 1, 'pace_minutes:km:6-10': 9, 'reviews:en': 40, reviews: 80 })
    expect(Object.keys(m).filter((k) => /pictures|99/.test(k))).toEqual([])
  })

  it('can only add a bounded amount: unknown cards and courses, and app builds past the daily cap, add nothing', async () => {
    const { app, db } = withDecks(['hello'], ['en-hi'])
    let ip = 0 // one device each, clear of the per-IP limit
    const post = (rep: DailyReport) => new Browser(app, `198.18.0.${++ip}`).fetch('POST', '/api/stats/daily', { reports: [rep] })
    const made = Array.from({ length: 400 }, (_, i) => ({ id: `made-up-${i}:listen`, answers: 1, fails: 0 }))
    expect((await post(report({ cards: [...made.slice(0, 398), { id: 'hello:say', answers: 1, fails: 0 }, { id: 'en-hi:listen', answers: 1, fails: 0 }] }))).status).toBe(204)
    expect(cards(db)).toHaveLength(2)
    expect((await post(report({ course: 'fr' as never }))).status).toBe(400)

    for (let i = 0; i < MAX_APPS_PER_DAY + 5; i++) await post(report({ app: `build${i}`, cards: [] }))
    const apps = Object.keys(metrics(db, daysAgo(1))).filter((m) => m.startsWith('app:'))
    expect(apps).toHaveLength(MAX_APPS_PER_DAY)
    // A build already counted that day keeps counting.
    await post(report({ app: 'abc1234', cards: [] }))
    expect(metrics(db, daysAgo(1))['app:abc1234']).toBe(2)
  })

  it('takes at most MAX_REPORT_REQUESTS_PER_MINUTE from everyone together', async () => {
    const { app } = withDecks(['hello'])
    let last = 0
    for (let i = 0; i <= MAX_REPORT_REQUESTS_PER_MINUTE; i++) last = (await new Browser(app, `198.18.${i >> 8}.${i & 255}`).fetch('POST', '/api/stats/daily', { reports: [] })).status
    expect(last).toBe(429)
  })
})
