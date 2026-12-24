// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, NEW_PERSON, type StudyEvent } from '../../src/shared/api'
import { MAX_EVENTS_PER_USER, SYNC_PAGE_SIZE, type SyncPage } from '../../src/server/routes/sync'
import { originFor } from '../../src/shared/content'
import { Browser, ORIGIN, setup, signUp } from './helpers'

const review = (deviceId: string, at: number, cardId = 'n1:listen'): StudyEvent => ({
  id: randomUUID(),
  cardId,
  kind: 'review',
  rating: 3,
  at,
  durationMs: 4200,
  deviceId,
})

const sync = (b: Browser, body: object) => b.json<SyncPage>('POST', '/api/sync', body)

describe('POST /api/sync', () => {
  it('stores event kinds it does not know yet (a newer client after a server rollback) and hands them back', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    const future = { id: randomUUID(), cardId: 'n1:listen', kind: 'skip', at: 1000, deviceId: 'phone' }
    const res = await sync(browser, { since: 0, events: [future] })
    expect(res.status).toBe(200)
    expect(res.body.events).toEqual([future])
    expect((await sync(browser, { since: 1, events: [{ ...future, id: randomUUID(), kind: 'Bad Kind' }] })).status).toBe(400)
    expect((await sync(browser, { since: 1, events: [{ ...future, id: randomUUID(), rating: 3 }] })).status).toBe(400)
  })

  it('requires a session', async () => {
    const { app } = setup()
    expect((await sync(new Browser(app), { since: 0, events: [] })).status).toBe(401)
  })

  it('refuses answers meant for another account than the one signed in', async () => {
    const { app } = setup()
    const { browser, me } = await signUp(app)
    const events = [review('phone', 1000)]
    expect((await sync(browser, { since: 0, events, account: 'someone-else' })).status).toBe(401)
    expect((await sync(browser, { since: 0, events: [], account: me.id })).body.events).toEqual([])
    expect((await sync(browser, { since: 0, events, account: me.id })).body.events).toHaveLength(1)
  })

  it('after an older backup is put back, a phone hears of it before it adds anything, and everything comes back', async () => {
    const { app, db } = setup()
    const { browser } = await signUp(app)
    const log = Array.from({ length: 12 }, (_, i) => review('phone', 1000 + i))
    await sync(browser, { since: 0, events: log.slice(0, 6) })
    // The backup holds the first 4. He studied on, so what he sends takes the server past his cursor again.
    db.prepare('DELETE FROM events WHERE seq > 4').run()
    const settings = { value: { newPerDay: 9 }, updatedAt: 5 }
    const res = await sync(browser, { since: 6, events: log.slice(6), settings })
    expect(res.body).toEqual({ cursor: 4, events: [], settings: null, hasMore: false }) // below `since`: the phone starts over
    expect((await sync(browser, { since: 0, events: log, settings })).body).toMatchObject({ cursor: 12, settings })
  })

  it('hears it too when others have studied on since: another event stands at its cursor', async () => {
    const { app, db } = setup()
    const { browser } = await signUp(app)
    const log = Array.from({ length: 9 }, (_, i) => review('phone', 1000 + i))
    await sync(browser, { since: 0, events: log.slice(0, 5) })
    // The backup held the first 3; the other phone has added 4 since.
    db.prepare('DELETE FROM events WHERE seq > 3').run()
    await sync(browser, { since: 3, last: log[2].id, events: log.slice(5) })
    const news = review('phone', 9000)
    const settings = { value: { newPerDay: 9 }, updatedAt: 5 }
    expect((await sync(browser, { since: 5, last: log[4].id, events: [news], settings })).body).toEqual({ cursor: 0, events: [], settings: null, hasMore: false })
    expect((await sync(browser, { since: 0, events: [...log, news] })).body).toMatchObject({ cursor: 10, settings: null })
    // The right one, and an app from before it was sent: as ever.
    expect((await sync(browser, { since: 3, last: log[2].id, events: [] })).body.events).toHaveLength(7)
    expect((await sync(browser, { since: 5, events: [] })).body.events).toHaveLength(5)
  })

  it('refuses times no clock has, and drops an answer time of more than a day', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    expect((await sync(browser, { since: 0, events: [review('phone', 1e17)] })).status).toBe(400)
    expect((await sync(browser, { since: 0, events: [], settings: { value: {}, updatedAt: 1e17 } })).status).toBe(400)
    const latest = { ...review('phone', 8.64e15), durationMs: 1e18 }
    const settings = { value: {}, updatedAt: 8.64e15 }
    expect((await sync(browser, { since: 0, events: [latest], settings })).status).toBe(200)
    // Read back again: one row too big for JavaScript used to end the account's sync for good.
    const { durationMs: _, ...kept } = latest
    expect((await sync(browser, { since: 0, events: [] })).body).toMatchObject({ events: [kept], settings })
  })

  it('is idempotent: pushing the same event twice stores it once', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    const e = review('phone', 1000)
    const first = await sync(browser, { since: 0, events: [e, e] })
    expect(first.status).toBe(200)
    expect(first.body).toEqual({ cursor: 1, events: [e], settings: null, hasMore: false })

    const again = await sync(browser, { since: 1, events: [e] })
    expect(again.body).toMatchObject({ cursor: 1, events: [], hasMore: false })
  })

  it('merges two devices and returns everything after the cursor', async () => {
    const { app } = setup()
    const { browser: phone } = await signUp(app)
    const laptop = new Browser(app)
    laptop.cookie = phone.cookie // same user, second device

    const p1 = review('phone', 1000)
    const l1 = review('laptop', 1500, 'n2:say')
    const p = await sync(phone, { since: 0, events: [p1] })
    expect(p.body.cursor).toBe(1)
    const l = await sync(laptop, { since: 0, events: [l1] })
    expect(l.body.events).toEqual([p1, l1])
    expect(l.body.cursor).toBe(2)

    const caughtUp = await sync(phone, { since: p.body.cursor, events: [] })
    expect(caughtUp.body.events).toEqual([l1])
    expect(caughtUp.body.cursor).toBe(2)
  })

  it('keeps users apart', async () => {
    const { app } = setup()
    const sam = await signUp(app, 'Sam')
    const friend = await signUp(app, 'Friend')
    const e = review('phone', 1)
    await sync(sam.browser, { since: 0, events: [e] })
    // Same event id from another user is a different event.
    expect((await sync(friend.browser, { since: 0, events: [e] })).body).toMatchObject({ cursor: 1, events: [e] })
    expect((await sync(friend.browser, { since: 0, events: [] })).body.events).toHaveLength(1)
  })

  it(`pages with hasMore past ${SYNC_PAGE_SIZE} events`, async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    const events = Array.from({ length: SYNC_PAGE_SIZE + 1200 }, (_, i) => review('phone', i))
    await sync(browser, { since: 0, events: events.slice(0, SYNC_PAGE_SIZE) })
    await sync(browser, { since: 0, events: events.slice(SYNC_PAGE_SIZE) })

    const page1 = await sync(browser, { since: 0, events: [] })
    expect(page1.body.hasMore).toBe(true)
    expect(page1.body.events).toHaveLength(SYNC_PAGE_SIZE)
    expect(page1.body.cursor).toBe(SYNC_PAGE_SIZE)
    const page2 = await sync(browser, { since: page1.body.cursor, events: [] })
    expect(page2.body).toMatchObject({ hasMore: false, cursor: SYNC_PAGE_SIZE + 1200 })
    expect(page2.body.events).toEqual(events.slice(SYNC_PAGE_SIZE))
  })

  it('rejects too many events in one push', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    const events = Array.from({ length: SYNC_PAGE_SIZE + 1 }, (_, i) => review('phone', i))
    expect((await sync(browser, { since: 0, events })).status).toBe(400)
  })

  it('validates events (ratings belong to reviews only)', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    const noRating = { ...review('phone', 1), rating: undefined }
    const bad = await sync(browser, { since: 0, events: [noRating] })
    expect(bad.status).toBe(400)
    expect((bad.body as unknown as { error: string }).error).toMatch(/rating/)
    const suspend: StudyEvent = { id: randomUUID(), cardId: 'n1:say', kind: 'suspend', at: 5, deviceId: 'phone' }
    expect((await sync(browser, { since: 0, events: [suspend] })).body.events).toEqual([suspend])
  })

  it('stores and hands on saved phrases (save / unsave), which carry no rating', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    const save: StudyEvent = { id: randomUUID(), cardId: 'n1:listen', kind: 'save', at: 5, deviceId: 'phone' }
    const unsave: StudyEvent = { id: randomUUID(), cardId: 'n1:listen', kind: 'unsave', at: 6, deviceId: 'laptop' }
    expect((await sync(browser, { since: 0, events: [save, unsave] })).body.events).toEqual([save, unsave])
    expect((await sync(browser, { since: 0, events: [{ ...save, id: randomUUID(), rating: 3 }] })).status).toBe(400)
  })

  it('rounds fractional timings instead of rejecting them', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    const e = { ...review('phone', 1000.4), durationMs: 812.7 }
    const res = await sync(browser, { since: 0, events: [e] })
    expect(res.body.events[0]).toMatchObject({ at: 1000, durationMs: 813 })
  })

  it('keeps an answer whose time is odd (the clock jumped back), without the time', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    const odd = { ...review('phone', 1000), durationMs: -89_117 }
    const next = review('phone', 2000)
    const res = await sync(browser, { since: 0, events: [odd, { ...review('phone', 1500), durationMs: 'x' }, next] })
    expect(res.status).toBe(200)
    expect(res.body.events.map((e) => e.durationMs)).toEqual([undefined, undefined, next.durationMs])
  })

  it('takes no new answers when the disk is nearly full, but still hands out what is there', async () => {
    let free = Infinity
    const { app } = setup({}, { freeDisk: () => free })
    const { browser } = await signUp(app)
    const e = review('phone', 1000)
    await sync(browser, { since: 0, events: [e] })
    free = 100 * 1024 * 1024
    expect((await sync(browser, { since: 1, events: [review('phone', 2000)] })).status).toBe(507)
    expect((await sync(browser, { since: 0, events: [] })).body.events).toEqual([e])
  })

  it('settings are last-write-wins on updatedAt', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    const v1 = { value: { ...DEFAULT_SETTINGS, newPerDay: 10 }, updatedAt: 2000 }
    expect((await sync(browser, { since: 0, events: [], settings: v1 })).body.settings).toEqual(v1)

    const older = { value: { ...DEFAULT_SETTINGS, newPerDay: 99 }, updatedAt: 1000 }
    expect((await sync(browser, { since: 0, events: [], settings: older })).body.settings).toEqual(v1)

    const newer = { value: { ...DEFAULT_SETTINGS, theme: 'dark', levels: { km: 2 } }, updatedAt: 3000 }
    expect((await sync(browser, { since: 0, events: [], settings: newer })).body.settings).toEqual(newer)
    expect((await sync(browser, { since: 0, events: [] })).body.settings).toEqual(newer)
  })

  it('keeps each app’s settings apart: English Daily never replaces Khmer Daily’s', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    const enOrigin = originFor('en', ORIGIN)
    const syncEn = async (body: object) => {
      const res = await browser.fetch('POST', '/api/sync', body, { origin: enOrigin })
      return { status: res.status, body: (await res.json()) as SyncPage }
    }
    const km = { value: { ...DEFAULT_SETTINGS, newPerDay: 10, levels: { km: 2 } }, updatedAt: 2000 }
    expect((await sync(browser, { since: 0, events: [], settings: km })).body.settings).toEqual(km)

    expect((await syncEn({ since: 0, events: [] })).body.settings).toBeNull()
    const en = { value: { ...DEFAULT_SETTINGS, theme: 'dark', levels: { en: 1 } }, updatedAt: 9000 }
    expect((await syncEn({ since: 0, events: [], settings: en })).body.settings).toEqual(en)

    // The newer English Daily write left Khmer Daily's settings alone, and vice versa.
    expect((await sync(browser, { since: 0, events: [] })).body.settings).toEqual(km)
    const km2 = { value: { ...km.value, newPerDay: 20 }, updatedAt: 9500 }
    await sync(browser, { since: 0, events: [], settings: km2 })
    expect((await syncEn({ since: 0, events: [] })).body.settings).toEqual(en)
  })

  it('keeps minutes a day, 0 for a fixed number included', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    for (const [i, minutesPerDay] of [10, 0].entries()) {
      const settings = { value: { ...DEFAULT_SETTINGS, ...NEW_PERSON, minutesPerDay }, updatedAt: i + 1 }
      expect((await sync(browser, { since: 0, events: [], settings })).body.settings).toEqual(settings)
    }
  })

  it('rejects out-of-range settings', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    const badMinutes = { value: { ...DEFAULT_SETTINGS, minutesPerDay: 900 }, updatedAt: 1 }
    expect((await sync(browser, { since: 0, events: [], settings: badMinutes })).status).toBe(400)
    const bad = { value: { ...DEFAULT_SETTINGS, desiredRetention: 3 }, updatedAt: 1 }
    expect((await sync(browser, { since: 0, events: [], settings: bad })).status).toBe(400)
    const badLevel = { value: { ...DEFAULT_SETTINGS, levels: { km: 12 } }, updatedAt: 1 }
    expect((await sync(browser, { since: 0, events: [], settings: badLevel })).status).toBe(400)
  })
})

describe('per-account cap', () => {
  it('refuses a push that would take an account past MAX_EVENTS_PER_USER, keeping what is there', async () => {
    const { app, db } = setup()
    const { browser, me } = await signUp(app)
    // Stand in for years of history: the cap counts by seq.
    db.prepare(
      `INSERT INTO events (user_id, seq, id, card_id, kind, rating, at, duration_ms, device_id, received_at)
       VALUES (?, ?, 'old', 'n1:listen', 'review', 3, 1, NULL, 'd', 1)`,
    ).run(me.id, MAX_EVENTS_PER_USER - 1)
    const full = await browser.json('POST', '/api/sync', { since: 0, events: [review('d', 2), review('d', 3)] })
    expect(full.status).toBe(413)
    expect(db.prepare('SELECT COUNT(*) AS n FROM events').get()).toEqual({ n: 1 })
    const last = { since: 0, events: [review('d', 2)] }
    expect((await browser.json('POST', '/api/sync', last)).status).toBe(200)
    // The same again, because the reply got lost: nothing new, so nothing to refuse.
    expect((await browser.json('POST', '/api/sync', last)).status).toBe(200)
  })
})
