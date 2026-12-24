// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { MAX_FLAGS_PER_DAY, MAX_OPEN_FLAGS } from '../../src/server/routes/flags'
import { Browser, setup, signUp } from './helpers'

type FlagRow = { id: string; note_id: string; kind: string; text: string | null; suggestion: string | null; deck_version: string | null; device_id: string | null; user_id: string | null }

const flag = (over: Record<string, unknown> = {}) => ({ id: 'flag-0001', noteId: 'n1', kind: 'wrong', text: ' tone ', ...over })
const rows = (db: ReturnType<typeof setup>['db']) => db.prepare('SELECT * FROM flags ORDER BY created_at').all() as FlagRow[]

describe('flags', () => {
  it('need no account, and land in one shared list with the deck version and device', async () => {
    const { app, db } = setup()
    const res = await new Browser(app).fetch('POST', '/api/flags', flag({ suggestion: 'ot te', deckVersion: 'abc123', deviceId: 'dev-1' }))
    expect(res.status).toBe(204)
    expect(rows(db)).toEqual([
      expect.objectContaining({ id: 'flag-0001', note_id: 'n1', kind: 'wrong', text: 'tone', suggestion: 'ot te', deck_version: 'abc123', device_id: 'dev-1', user_id: null }),
    ])
  })

  it('say which card they were raised on (a reply, a scene…), when the app says', async () => {
    const { app, db } = setup()
    const b = new Browser(app)
    expect((await b.fetch('POST', '/api/flags', flag({ cardKind: 'reply' }))).status).toBe(204)
    expect((await b.fetch('POST', '/api/flags', flag({ id: 'flag-0002' }))).status).toBe(204)
    expect(rows(db).map((r) => (r as FlagRow & { card_kind: string | null }).card_kind)).toEqual(['reply', null])
    expect((await b.json('POST', '/api/flags', flag({ id: 'flag-0003', cardKind: 'Reply!' }))).status).toBe(400)
  })

  it('record who flagged when they sync', async () => {
    const { app, db } = setup()
    const { browser, me } = await signUp(app)
    expect((await browser.fetch('POST', '/api/flags', flag())).status).toBe(204)
    expect(rows(db)[0].user_id).toBe(me.id)
  })

  it('are idempotent on id (a retried request is stored once)', async () => {
    const { app, db } = setup()
    const b = new Browser(app)
    await b.fetch('POST', '/api/flags', flag())
    await b.fetch('POST', '/api/flags', flag())
    expect(rows(db)).toHaveLength(1)
  })

  it('reject bad input', async () => {
    const { app } = setup()
    const b = new Browser(app)
    expect((await b.json('POST', '/api/flags', flag({ kind: 'ok' }))).status).toBe(400)
    expect((await b.json('POST', '/api/flags', flag({ id: undefined }))).status).toBe(400)
    expect((await b.json('POST', '/api/flags', flag({ text: 'x'.repeat(2001) }))).status).toBe(400)
  })

  it('keep the phone it was sent from, as the form showed it', async () => {
    const { app, db } = setup()
    await new Browser(app).fetch('POST', '/api/flags', flag({ phone: 'iPhone, Safari 18, app 1223-2fa365e' }))
    expect(db.prepare('SELECT phone FROM flags').get()).toEqual({ phone: 'iPhone, Safari 18, app 1223-2fa365e' })
  })

  it('keep the words that were on the screen; an older app sends none', async () => {
    const { app, db } = setup()
    const b = new Browser(app)
    await b.fetch('POST', '/api/flags', flag({ shown: 'ទៅណា?\ntov naa?\nWhere to?' }))
    await b.fetch('POST', '/api/flags', flag({ id: 'flag-0002' }))
    expect(db.prepare('SELECT shown FROM flags ORDER BY id').all()).toEqual([{ shown: 'ទៅណា?\ntov naa?\nWhere to?' }, { shown: null }])
  })

  const fill = (db: ReturnType<typeof setup>['db'], n: number, at: number, cleared: number | null = null) =>
    db
      .prepare(
        `WITH RECURSIVE i(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM i WHERE n < ?)
         INSERT INTO flags (id, note_id, kind, created_at, cleared_at) SELECT 'f' || n, 'n1', 'wrong', ?, ? FROM i`,
      )
      .run(n, at, cleared)

  it('wait (503) while the inbox is full, and there is room again once it is cleared', async () => {
    const { app, db } = setup()
    fill(db, MAX_OPEN_FLAGS, 1)
    const b = new Browser(app)
    const res = await b.fetch('POST', '/api/flags', flag())
    expect(res.status).toBe(503)
    expect(res.headers.get('retry-after')).toBe('3600')
    db.exec('UPDATE flags SET cleared_at = 2')
    expect((await b.fetch('POST', '/api/flags', flag())).status).toBe(204)
  })

  it('wait (503) once a day has brought MAX_FLAGS_PER_DAY, cleared or not; one that is here already is fine', async () => {
    const { app, db } = setup()
    fill(db, MAX_FLAGS_PER_DAY, Date.now(), Date.now())
    const b = new Browser(app)
    expect((await b.fetch('POST', '/api/flags', flag())).status).toBe(503)
    db.prepare(`UPDATE flags SET id = 'flag-0001' WHERE id = 'f1'`).run()
    expect((await b.fetch('POST', '/api/flags', flag())).status).toBe(204)
    db.exec(`UPDATE flags SET created_at = created_at - ${25 * 3_600_000}`)
    expect((await b.fetch('POST', '/api/flags', flag({ id: 'flag-0002' }))).status).toBe(204)
  })

  it('are rate limited per client', async () => {
    const { app } = setup()
    const b = new Browser(app, '198.51.100.7')
    const statuses: number[] = []
    for (let i = 0; i < 31; i++) statuses.push((await b.fetch('POST', '/api/flags', flag({ id: `flag-${String(i).padStart(4, '0')}` }))).status)
    expect(statuses.slice(0, 30).every((s) => s === 204)).toBe(true)
    expect(statuses[30]).toBe(429)
  })
})
