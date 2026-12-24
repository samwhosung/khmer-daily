import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, NEW_PERSON, type StudyEvent, type SyncRequest, type SyncResponse, type VersionedSettings } from '@shared/api'
import { db, getMeta } from '@web/lib/db'
import { eventLog, loadEvents, logEvent, recordEvent, releaseHeld, undoEvent } from '@web/lib/events'
import { sendFlag } from '@web/lib/flags'
import { markSignedOut, session, setMe } from '@web/lib/session'
import { settleAdult } from '@web/lib/adult'
import { settleMinutes } from '@web/lib/settleMinutes'
import { fillSettings, pendingSettings, settingsStore, updateSettings } from '@web/lib/settings'
import { rebaseOnAccount, syncNow, syncStatus, wipeLocalData } from '@web/lib/sync'

const me = { id: 'u1', name: 'Sam', createdAt: 0, passkeys: [] }

/** A fake server: stores events by id with a seq and pages responses, like the real one. */
function fakeServer(pageSize = 1000) {
  let rows: (StudyEvent & { seq: number })[] = []
  let settings: VersionedSettings | null = null
  const requests: SyncRequest[] = []
  const handle = (req: SyncRequest): SyncResponse => {
    requests.push(structuredClone(req))
    for (const e of req.events) if (!rows.some((r) => r.id === e.id)) rows.push({ ...e, seq: rows.length + 1 })
    if (req.settings && (!settings || req.settings.updatedAt > settings.updatedAt)) settings = req.settings
    const after = rows.filter((r) => r.seq > req.since)
    const page = after.slice(0, pageSize)
    return { cursor: page.at(-1)?.seq ?? rows.length, events: page, hasMore: after.length > pageSize, settings }
  }
  return {
    requests,
    get rows() {
      return rows
    },
    get settings() {
      return settings
    },
    reset: () => (rows = []),
    setSettings: (s: VersionedSettings) => (settings = s),
    fetch: vi.fn(async (_url: string, init: RequestInit) => Response.json(handle(JSON.parse(String(init.body))))),
  }
}

const remoteEvent = (id: string, at: number): StudyEvent => ({ id, cardId: 'hello:listen', kind: 'review', rating: 3, at, deviceId: 'other' })

let server: ReturnType<typeof fakeServer>

async function useServer(pageSize?: number) {
  server = fakeServer(pageSize)
  vi.stubGlobal('fetch', server.fetch)
}

beforeEach(async () => {
  await wipeLocalData()
  await setMe(me)
  await useServer()
})

afterEach(() => vi.unstubAllGlobals())

describe('sync', () => {
  it('pushes unsynced events, pulls remote ones and keeps the cursor', async () => {
    server.rows.push({ ...remoteEvent('r1', 1000), seq: 1 })
    const a = await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    await syncNow()

    expect(server.requests[0]).toMatchObject({ since: 0, events: [a] })
    expect(eventLog.get().events.map((e) => e.id)).toEqual(['r1', a.id])
    expect(eventLog.get().unsynced.size).toBe(0)
    expect(await getMeta('cursor')).toBe(2)
    expect(syncStatus.get().status).toBe('idle')

    await syncNow()
    expect(server.requests[1]).toMatchObject({ since: 2, events: [] })
  })

  it('dedupes by id when the server echoes our events or repeats remote ones', async () => {
    const a = await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    server.rows.push({ ...remoteEvent('r1', 1000), seq: 1 })
    await syncNow()
    // A lost response: the client retries from an old cursor and receives everything again.
    server.fetch.mockImplementationOnce(async () =>
      Response.json({ cursor: 2, events: [...server.rows, ...server.rows], hasMore: false, settings: null }),
    )
    await syncNow()
    const ids = eventLog.get().events.map((e) => e.id)
    expect(ids.sort()).toEqual([a.id, 'r1'].sort())
    expect(server.rows).toHaveLength(2)
  })

  it('merges to the same log whichever device syncs first', async () => {
    server.rows.push({ ...remoteEvent('r2', 5000), seq: 1 }, { ...remoteEvent('r1', 1000), seq: 2 })
    await recordEvent({ cardId: 'hello:listen', kind: 'review', rating: 1, at: 3000 })
    await syncNow()
    expect(eventLog.get().events.map((e) => e.at)).toEqual([1000, 3000, 5000])
  })

  it('pulls page after page while the server has more', async () => {
    await useServer(2)
    server.rows.push(...[1, 2, 3, 4, 5].map((n) => ({ ...remoteEvent(`r${n}`, n * 1000), seq: n })))
    await syncNow()
    expect(server.requests.map((r) => r.since)).toEqual([0, 2, 4])
    expect(eventLog.get().events).toHaveLength(5)
    expect(await getMeta('cursor')).toBe(5)
  })

  it('re-uploads everything when the server was reset (cursor went backwards)', async () => {
    await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    server.rows.push({ ...remoteEvent('r1', 1000), seq: 1 })
    await syncNow()
    expect(await getMeta('cursor')).toBe(2)
    server.reset()
    await syncNow()
    expect(server.rows.map((r) => r.id).sort()).toEqual(eventLog.get().events.map((e) => e.id).sort())
    expect(eventLog.get().unsynced.size).toBe(0)
    expect(await getMeta('cursor')).toBe(2)
  })

  it('stays unsynced and reports offline when the network is down, then recovers', async () => {
    server.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const a = await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    await syncNow()
    expect(syncStatus.get().status).toBe('offline')
    expect(eventLog.get().unsynced.has(a.id)).toBe(true)
    await syncNow()
    expect(eventLog.get().unsynced.size).toBe(0)
  })

  it.each([507, 413])('refused with %i, the server full: what others sent still arrives, and his own go up once there is room', async (status) => {
    let full = true
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) =>
      full && (JSON.parse(String(init.body)) as SyncRequest).events?.length ? Response.json({ error: 'Full.' }, { status }) : server.fetch(url, init),
    )
    server.rows.push({ ...remoteEvent('tablet', 1000), seq: 1 })
    const mine = await recordEvent({ cardId: 'thanks:say', kind: 'review', rating: 3 })
    await syncNow()
    expect(eventLog.get().events.map((e) => e.id)).toContain('tablet')
    expect([...eventLog.get().unsynced]).toEqual([mine.id])
    expect(syncStatus.get().status).toBe('error')
    full = false
    await syncNow()
    expect(server.rows.map((r) => r.id)).toEqual(['tablet', mine.id])
    expect(eventLog.get().unsynced.size).toBe(0)
  })

  it('a request that takes too long is a bad connection, not an error', async () => {
    server.fetch.mockRejectedValueOnce(new DOMException('signal timed out', 'TimeoutError'))
    await syncNow()
    expect(syncStatus.get().status).toBe('offline')
  })

  it('drops back to local-only on a 401, keeping everything on the device', async () => {
    const a = await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    server.fetch.mockResolvedValueOnce(Response.json({ error: 'Not signed in' }, { status: 401 }))
    await syncNow()
    expect(syncStatus.get().status).toBe('local')
    expect(session.get().status).toBe('local')
    expect(eventLog.get().unsynced.has(a.id)).toBe(true)
  })

  it('settings: last write wins on updatedAt', async () => {
    updateSettings({ newPerDay: 25, adult: true })
    await syncNow()
    expect(server.requests[0].settings?.value.newPerDay).toBe(25)
    expect(settingsStore.get().dirty).toBe(false)

    server.setSettings({ value: { ...DEFAULT_SETTINGS, newPerDay: 5 }, updatedAt: Date.now() + 10_000 })
    await syncNow()
    expect(settingsStore.get().value.newPerDay).toBe(5)

    // An older server copy doesn't overwrite a newer local edit.
    server.setSettings({ value: { ...DEFAULT_SETTINGS, newPerDay: 7 }, updatedAt: 1 })
    updateSettings({ newPerDay: 30 })
    await syncNow()
    expect(settingsStore.get().value.newPerDay).toBe(30)
  })

  it('undo works until the event has synced', async () => {
    const a = await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    expect(await undoEvent(a.id)).toBe(true)
    expect(eventLog.get().events).toHaveLength(0)
    const b = await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    await syncNow()
    expect(await undoEvent(b.id)).toBe(false)
    expect(eventLog.get().events).toHaveLength(1)
  })

  it('a keepalive sync (page being hidden or closed) sends its request without waiting on IndexedDB', async () => {
    await syncNow() // warm: the cursor is known
    await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    updateSettings({ theme: 'dark' })
    const before = server.fetch.mock.calls.length
    void syncNow({ keepalive: true })
    // A closing page only gets microtasks; IndexedDB requests need a task to complete.
    for (let i = 0; i < 20; i++) await Promise.resolve()
    expect(server.fetch.mock.calls.length).toBe(before + 1)
    const [, init] = server.fetch.mock.calls[before]
    expect(init.keepalive).toBe(true)
    expect(JSON.parse(String(init.body))).toMatchObject({ since: 0, events: [{ cardId: 'thanks:listen' }], settings: { value: { theme: 'dark' } } })
  })

  it('an answer and its Undo go to the disk before the screen changes, and are committed at once', async () => {
    // Closing the app right after the tap drops a write the browser hasn't been handed yet.
    await loadEvents()
    const order: string[] = []
    for (const kind of ['put', 'delete'] as const) {
      const real = IDBObjectStore.prototype[kind] as (...a: unknown[]) => IDBRequest
      vi.spyOn(IDBObjectStore.prototype, kind).mockImplementation(function (this: IDBObjectStore, ...a: unknown[]) {
        order.push(kind)
        return real.apply(this, a) as never
      })
    }
    const commit = IDBTransaction.prototype.commit
    vi.spyOn(IDBTransaction.prototype, 'commit').mockImplementation(function (this: IDBTransaction) {
      order.push('commit')
      commit.call(this)
    })
    const stop = eventLog.subscribe(() => void Promise.resolve().then(() => order.push('screen')))
    const { event, saved } = await logEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    await saved
    await undoEvent(event.id)
    await vi.waitFor(() => expect(order).toHaveLength(6))
    stop()
    vi.restoreAllMocks()
    expect(order).toEqual(['put', 'commit', 'screen', 'delete', 'commit', 'screen'])
  })

  it('logEvent: in memory at once, on disk after; an undo before the write still wins', async () => {
    const stored = async () => (await (await db()).getAll('events')).map((e) => e.id)
    const { event: a, saved } = await logEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    expect(eventLog.get().unsynced.has(a.id)).toBe(true)
    await saved
    expect(await stored()).toEqual([a.id])

    // Answer and undo straight away, as a fast learner can: nothing is left behind.
    const { event: b, saved: bSaved } = await logEvent({ cardId: 'hello:listen', kind: 'review', rating: 1 })
    expect(await undoEvent(b.id)).toBe(true)
    await bSaved
    await (await db()).get('events', a.id) // a later transaction: the delete has run
    expect(await stored()).toEqual([a.id])
    expect(eventLog.get().events.map((e) => e.id)).toEqual([a.id])
  })
})

describe('the newest answer waits for a possible undo', () => {
  const answer = async (cardId: string) => {
    const { event, saved } = await logEvent({ cardId, kind: 'review', rating: 3 }, { hold: true })
    await saved
    return event
  }
  const sent = () => server.requests.flatMap((r) => r.events.map((e) => e.id))

  it('is on disk at once and only its upload waits, until the next answer', async () => {
    const a = await answer('thanks:listen')
    expect(await (await db()).get('events', a.id)).toMatchObject({ synced: false })
    await syncNow()
    expect(sent()).toEqual([])
    expect(syncStatus.get().status).toBe('idle') // the sync ends; it doesn't wait for the held one
    expect(await undoEvent(a.id)).toBe(true)

    const b = await answer('thanks:listen')
    const c = await answer('hello:listen')
    await syncNow()
    expect(sent()).toEqual([b.id])
    expect(await undoEvent(b.id)).toBe(false)
    expect(await undoEvent(c.id)).toBe(true)
  })

  it('goes up once he leaves, after a minute, or with any other change', async () => {
    const a = await answer('thanks:listen')
    releaseHeld()
    await syncNow()
    expect(sent()).toEqual([a.id])

    const b = await answer('hello:listen')
    const c = await recordEvent({ cardId: 'thanks:listen', kind: 'suspend' })
    await syncNow()
    expect(sent().sort()).toEqual([a.id, b.id, c.id].sort()) // the same millisecond: by id

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      const { event: d } = await logEvent({ cardId: 'hello:listen', kind: 'review', rating: 3 }, { hold: true })
      vi.advanceTimersByTime(59_000)
      expect(eventLog.get().held).toBe(d.id)
      vi.advanceTimersByTime(1_000)
      expect(eventLog.get().held).toBeUndefined()
      expect(eventLog.get().unsynced.has(d.id)).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('a held answer survives the server forgetting everything', async () => {
    await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    await syncNow()
    const held = await answer('hello:listen')
    server.reset()
    await syncNow()
    expect(server.rows).toHaveLength(1)
    releaseHeld()
    await syncNow()
    expect(server.rows.map((r) => r.id)).toContain(held.id)
    expect(eventLog.get().unsynced.size).toBe(0)
  })
})

describe('without an account', () => {
  beforeEach(() => markSignedOut())

  it('keeps answers on the device, then uploads them when sync is turned on', async () => {
    const a = await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    await syncNow()
    expect(server.fetch).not.toHaveBeenCalled()
    expect(syncStatus.get().status).toBe('local')
    expect(eventLog.get().unsynced.has(a.id)).toBe(true)

    server.rows.push({ ...remoteEvent('r1', 1000), seq: 1 })
    await setMe(me)
    await syncNow()
    expect(server.rows.map((r) => r.id).sort()).toEqual(['r1', a.id].sort())
    expect(eventLog.get().events.map((e) => e.id)).toEqual(['r1', a.id])
    expect(eventLog.get().unsynced.size).toBe(0)
  })

  it('joining a different account uploads everything on the device from the start', async () => {
    await setMe(me)
    const a = await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    await syncNow()
    expect(await getMeta('cursor')).toBe(1)

    markSignedOut()
    await useServer() // the other account starts empty
    await rebaseOnAccount()
    await setMe({ ...me, id: 'u2' })
    await syncNow()
    // It listens first (what does this account have?), then speaks.
    expect(server.requests[0]).toEqual({ since: 0, events: [], account: 'u2' })
    expect(server.requests[1]).toMatchObject({ since: 0, events: [a] })
    expect(server.rows.map((r) => r.id)).toEqual([a.id])
  })

  it('says at once that nothing waits to be backed up, also while a flag hangs on a weak connection', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await sendFlag({ noteId: 'hello', kind: 'wrong', text: 'sounds off', deckVersion: 'v1' })
    let answer = (_: Response) => {}
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((done) => (answer = done))))
    syncStatus.set({ status: 'offline', lastSyncedAt: null }) // as after signing out without a connection
    const sync = syncNow()
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(syncStatus.get().status).toBe('local')
    answer(new Response(null, { status: 204 }))
    await sync
  })

  it('sends flags without an account; offline ones wait and go up with the next sync', async () => {
    const posted: unknown[] = []
    let online = false
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit) => {
        if (url !== '/api/flags') return server.fetch(url, init)
        if (!online) throw new TypeError('Failed to fetch')
        posted.push(JSON.parse(String(init.body)))
        return new Response(null, { status: 204 })
      }),
    )
    await sendFlag({ noteId: 'hello', kind: 'wrong', text: 'sounds off', deckVersion: 'v1' })
    expect(posted).toEqual([])
    expect(await (await db()).count('outbox')).toBe(1)

    online = true
    await syncNow() // still no account
    await vi.waitFor(async () => expect(await (await db()).count('outbox')).toBe(0)) // it doesn't wait for them
    expect(posted).toMatchObject([{ noteId: 'hello', kind: 'wrong', text: 'sounds off', deckVersion: 'v1' }])
    expect((posted[0] as { deviceId?: string }).deviceId).toBeTruthy()
    expect(syncStatus.get().status).toBe('local')
  })
})

describe('joining an account: its settings win', () => {
  const other = { ...me, id: 'u2' }
  const account = (value: Partial<typeof DEFAULT_SETTINGS>, updatedAt = 1000): VersionedSettings => ({ value: { ...DEFAULT_SETTINGS, ...value }, updatedAt })
  /** What signing in does (lib/auth.ts signedIn) on a device that wasn't on this account. */
  const join = async () => {
    await rebaseOnAccount()
    await setMe(other)
  }

  it('drops this device’s newer settings, and never sends them', async () => {
    updateSettings({ levels: { km: 2 }, theme: 'dark' })
    server.setSettings(account({ newPerDay: 25, adult: true }))
    await join()
    await syncNow()
    expect(settingsStore.get()).toMatchObject({ value: { newPerDay: 25, theme: 'system', levels: {}, adult: true }, updatedAt: 1000, dirty: false })
    expect(server.settings).toEqual(account({ newPerDay: 25, adult: true }))
    expect(server.requests.some((r) => r.settings)).toBe(false)

    // Joined: from here the last write wins, as before.
    updateSettings({ newPerDay: 30 })
    await syncNow()
    expect(server.settings?.value).toMatchObject({ newPerDay: 30, adult: true })
  })

  it('gives this device’s settings to an account that has none', async () => {
    updateSettings({ newPerDay: 20, adult: false })
    const a = await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    await join()
    await syncNow()
    expect(server.settings?.value).toMatchObject({ newPerDay: 20, adult: false })
    expect(server.rows.map((r) => r.id)).toEqual([a.id])
    expect(settingsStore.get().dirty).toBe(false)
  })

  it('an interrupted first sync loses nothing: it listens again next time', async () => {
    updateSettings({ newPerDay: 20 })
    const a = await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    server.setSettings(account({ newPerDay: 25 }))
    server.rows.push({ ...remoteEvent('r1', 1000), seq: 1 })
    await join()
    server.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await syncNow()
    expect(await getMeta('joining')).toMatchObject({ newPerDay: 20 })
    await syncNow()
    expect(settingsStore.get().value.newPerDay).toBe(25)
    expect(server.settings?.value.newPerDay).toBe(25)
    expect(server.rows.map((r) => r.id).sort()).toEqual([a.id, 'r1'].sort())
    expect(eventLog.get().events).toHaveLength(2)
    expect(await getMeta('joining')).toBeNull()
  })

  it('what he changes after joining, before the first sync is through, stays: on top of the account’s', async () => {
    updateSettings({ newPerDay: 20, theme: 'dark', levels: { km: 1 } })
    server.setSettings(account({ newPerDay: 25, levels: { km: 2 }, adult: true }))
    await join()
    server.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await syncNow()
    updateSettings({ autoplay: false })
    await syncNow()
    const merged = { newPerDay: 25, theme: 'system', levels: { km: 2 }, adult: true, autoplay: false }
    expect(settingsStore.get()).toMatchObject({ value: merged, dirty: false })
    expect(server.settings?.value).toMatchObject(merged)
  })

  it('the switch filled in by the app meanwhile is not a change of his', async () => {
    await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    server.setSettings(account({ adult: false }))
    server.rows.push({ ...remoteEvent('r1', 1000), seq: 1 }) // he studied there with it off
    await join()
    settleAdult() // as after a restart in the middle
    expect(settingsStore.get().value.adult).toBe(true)
    await syncNow()
    expect(settingsStore.get().value.adult).toBe(false)
    expect(server.settings).toEqual(account({ adult: false }))
  })

  it('defaults nobody chose, sent along by a device he only looked at, don’t replace his settings', async () => {
    updateSettings({ newPerDay: 20, theme: 'dark' })
    await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    settleAdult()
    server.setSettings(account({ adult: false }, 0))
    await join()
    await syncNow()
    const his = { newPerDay: 20, theme: 'dark', adult: true }
    expect(settingsStore.get()).toMatchObject({ value: his, dirty: false })
    expect(server.settings?.value).toMatchObject(his)
  })

  it('nobody chose anything on either side: on for whoever brings answers, and the account hears of it', async () => {
    await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    settleAdult()
    server.setSettings(account({ adult: false }, 0))
    await join()
    await syncNow()
    expect(settingsStore.get()).toMatchObject({ value: { adult: true }, dirty: false })
    expect(server.settings).toMatchObject({ value: { adult: true }, updatedAt: 1 })

    // Still nobody's choice: the next phone's own settings aren't replaced by these either.
    await wipeLocalData()
    markSignedOut()
    updateSettings({ newPerDay: 30 })
    settleAdult()
    expect(settingsStore.get().value.adult).toBe(false)
    await join()
    await syncNow()
    expect(settingsStore.get()).toMatchObject({ value: { newPerDay: 30, adult: true }, dirty: false })
    expect(server.settings?.value).toMatchObject({ newPerDay: 30, adult: true })
  })

  it('a new phone’s own “off” doesn’t beat the “on” of an account with answers', async () => {
    markSignedOut()
    settleAdult()
    expect(settingsStore.get()).toMatchObject({ value: { adult: false }, updatedAt: 0 })
    server.setSettings(account({ adult: true }, 0))
    server.rows.push({ ...remoteEvent('r1', 1000), seq: 1 })
    await join()
    await syncNow()
    expect(settingsStore.get().value.adult).toBe(true)
    expect(server.settings?.value.adult).toBe(true)
  })

  it('an “off” on an account nobody has studied on doesn’t hide the phrases of whoever brings answers', async () => {
    await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    settleAdult()
    server.setSettings(account({ theme: 'dark', adult: false }))
    await join()
    await syncNow()
    await syncNow()
    expect(settingsStore.get()).toMatchObject({ value: { theme: 'dark', adult: true }, dirty: false })
    expect(server.settings?.value).toMatchObject({ theme: 'dark', adult: true })
  })

  it('an account from before the adult switch: on if it has answers, whatever this device says', async () => {
    updateSettings({ adult: false })
    server.setSettings(account({ newPerDay: 25 }))
    server.rows.push({ ...remoteEvent('r1', 1000), seq: 1 })
    await join()
    await syncNow()
    expect(settingsStore.get().value).toMatchObject({ newPerDay: 25, adult: true })
    await syncNow()
    expect(server.settings?.value).toMatchObject({ newPerDay: 25, adult: true })
  })

  it('hears the whole account before deciding: its first Khmer answer may be pages in', async () => {
    await useServer(5)
    updateSettings({ adult: false })
    server.setSettings(account({ newPerDay: 25 }))
    for (let i = 0; i < 12; i++) server.rows.push({ ...remoteEvent(`en${i}`, 1000 + i), cardId: 'en-hello:listen', seq: i + 1 })
    server.rows.push({ ...remoteEvent('r1', 9000), seq: 13 })
    await join()
    await syncNow()
    // Three pages of listening before it says anything.
    expect(server.requests.slice(0, 3).map((r) => r.settings)).toEqual([undefined, undefined, undefined])
    expect(settingsStore.get().value).toMatchObject({ newPerDay: 25, adult: true })
  })

  it('jaa and the topics: the account’s own stand; one that never heard of them takes this phone’s', async () => {
    updateSettings({ learner: 'man', topics: ['school'] })
    server.setSettings(account({ learner: 'woman', topics: ['night'] }))
    await join()
    await syncNow()
    expect(settingsStore.get().value).toMatchObject({ learner: 'woman', topics: ['night'] })

    await wipeLocalData()
    markSignedOut()
    updateSettings({ learner: 'woman', topics: ['school'] })
    server.setSettings(account({ newPerDay: 25 })) // saved by an app from before them
    server.rows.push({ ...remoteEvent('r1', 1000), seq: 1 })
    await join()
    await syncNow()
    const hers = { newPerDay: 25, learner: 'woman', topics: ['school'] }
    expect(settingsStore.get().value).toMatchObject(hers)
    await syncNow()
    expect(server.settings?.value).toMatchObject(hers)
  })

  it('a skipped question on a new phone doesn’t reorder the phrases of someone from before topics', async () => {
    fillSettings({ topics: [] })
    server.setSettings(account({ newPerDay: 25 }))
    server.rows.push({ ...remoteEvent('r1', 1000), seq: 1 })
    await join()
    await syncNow()
    await syncNow()
    expect(settingsStore.get().value.topics).toBeUndefined()
    expect(server.settings?.value.topics).toBeUndefined()

    // An account nobody has studied on: he's new, so it stands.
    await wipeLocalData()
    markSignedOut()
    server.rows.length = 0
    fillSettings({ topics: [] })
    server.setSettings(account({ newPerDay: 25 }))
    await join()
    await syncNow()
    expect(settingsStore.get().value.topics).toEqual([])
  })

  it('jaa picked after joining, before the first sync is through, stays', async () => {
    server.setSettings(account({ newPerDay: 25, learner: 'man' }))
    await join()
    server.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await syncNow()
    updateSettings({ learner: 'woman' })
    await syncNow()
    expect(settingsStore.get().value).toMatchObject({ newPerDay: 25, learner: 'woman' })
    expect(server.settings?.value).toMatchObject({ newPerDay: 25, learner: 'woman' })
  })

  it('settings from an older app on another phone don’t wipe jaa and the topics', async () => {
    await join()
    await syncNow()
    updateSettings({ learner: 'woman', topics: ['school'] })
    await syncNow()
    const later = Date.now() + 60_000
    server.setSettings(account({ newPerDay: 30 }, later))
    await syncNow()
    await syncNow()
    const both = { newPerDay: 30, learner: 'woman', topics: ['school'] }
    expect(settingsStore.get().value).toMatchObject(both)
    expect(server.settings?.value).toMatchObject(both)
  })

  it('answers this device brings along don’t count as the account’s', async () => {
    updateSettings({ adult: false })
    await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    await join()
    await syncNow()
    expect(settingsStore.get().value.adult).toBe(false)
    expect(server.settings?.value.adult).toBe(false)
  })
})

describe('the adult switch is written down once', () => {
  it('no account: on with answers, off without', async () => {
    markSignedOut()
    settleAdult()
    expect(settingsStore.get()).toMatchObject({ value: { adult: false }, updatedAt: 0 })
    // It doesn't flip once he starts answering.
    await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    settleAdult()
    expect(settingsStore.get().value.adult).toBe(false)

    await wipeLocalData()
    await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    settleAdult()
    expect(settingsStore.get().value.adult).toBe(true)
  })

  it('an English Daily answer in the same account doesn’t make someone a Khmer learner', async () => {
    markSignedOut()
    await recordEvent({ cardId: 'en-hello:listen', kind: 'review', rating: 3 })
    settleAdult()
    expect(settingsStore.get().value.adult).toBe(false)
  })

  it('signed in without answers here: waits for the sync', async () => {
    settleAdult()
    expect(settingsStore.get().value.adult).toBeUndefined()
    server.rows.push({ ...remoteEvent('r1', 1000), seq: 1 })
    await syncNow()
    expect(settingsStore.get().value.adult).toBe(true)
  })

  it('never beats a change made on another device', async () => {
    updateSettings({ newPerDay: 10 })
    await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
    await syncNow()
    const mine = settingsStore.get()
    // Another device changed something later; this one fills in the switch only now, still offline.
    server.setSettings({ value: { ...mine.value, adult: undefined, newPerDay: 40 }, updatedAt: mine.updatedAt + 5 })
    await syncNow()
    expect(settingsStore.get().value).toMatchObject({ newPerDay: 40, adult: true })
  })

  it('survives an older app’s save, which leaves it out', async () => {
    updateSettings({ adult: false })
    await syncNow()
    server.setSettings({ value: { ...DEFAULT_SETTINGS, newPerDay: 7 }, updatedAt: Date.now() + 10_000 })
    await syncNow()
    expect(settingsStore.get().value).toMatchObject({ newPerDay: 7, adult: false })
    expect(pendingSettings()?.value.adult).toBe(false)
  })
})

describe('how much a day a new person starts with (decisions/0019)', () => {
  const before = { newPerDay: 15, practicePerDay: 5 }
  const answer = () => recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3 })
  /** What the app does on every open (App.tsx). */
  const open = () => {
    settleAdult()
    settleMinutes()
  }
  /** A fresh phone: opened, maybe something picked, then signed in to an account it wasn't on. */
  const newPhone = async (pick?: Parameters<typeof updateSettings>[0]) => {
    await wipeLocalData()
    markSignedOut()
    open()
    if (pick) updateSettings(pick)
    await rebaseOnAccount()
    await setMe({ ...me, id: 'u2' })
    await syncNow()
    await syncNow()
  }
  const theirs = () => server.rows.push({ ...remoteEvent('r1', 1000), seq: 1 })

  it('new here: 10 minutes, and it stays that once he answers', async () => {
    markSignedOut()
    open()
    expect(settingsStore.get()).toMatchObject({ value: NEW_PERSON, updatedAt: 0 })
    updateSettings({ minutesPerDay: 20 })
    open()
    await answer()
    open()
    expect(settingsStore.get().value).toMatchObject({ minutesPerDay: 20, newPerDay: 5 })
  })

  it('with an answer, or a number of his own, nothing is written', async () => {
    markSignedOut()
    updateSettings({ newPerDay: 10 })
    open()
    expect(settingsStore.get().value).toMatchObject({ newPerDay: 10, practicePerDay: 5 })
    expect(settingsStore.get().value.minutesPerDay).toBeUndefined()

    await wipeLocalData()
    await answer()
    open()
    expect(settingsStore.get().value).toMatchObject(before)
    expect(settingsStore.get().value.minutesPerDay).toBeUndefined()
  })

  it('signed in without answers here: waits for the sync', async () => {
    open()
    expect(settingsStore.get().value.minutesPerDay).toBeUndefined()
    await syncNow()
    expect(settingsStore.get().value).toMatchObject(NEW_PERSON)

    await wipeLocalData()
    await setMe(me)
    theirs()
    await syncNow()
    open()
    expect(settingsStore.get().value.minutesPerDay).toBeUndefined()
    expect(settingsStore.get().value).toMatchObject(before)
  })

  it('a new phone on an account from before that nobody ever set: 15 and 5, there and here', async () => {
    // Nothing stored (English Daily), or only the adult switch the app filled in; and baat or jaa picked before signing in.
    for (const account of [null, { value: { ...DEFAULT_SETTINGS, adult: true }, updatedAt: 0 }])
      for (const pick of [undefined, { learner: 'woman' as const }]) {
        await useServer()
        if (account) server.setSettings(account)
        theirs()
        await newPhone(pick)
        for (const value of [settingsStore.get().value, server.settings!.value]) {
          expect(value).toMatchObject({ ...before, minutesPerDay: 0, ...pick })
        }
        open()
        expect(settingsStore.get()).toMatchObject({ value: { ...before, minutesPerDay: 0 }, dirty: false })
      }
  })

  it('an account from before with settings of its own: they win, and he isn’t given minutes', async () => {
    server.setSettings({ value: { ...DEFAULT_SETTINGS, newPerDay: 25, adult: true }, updatedAt: 1000 })
    theirs()
    await newPhone()
    open()
    expect(settingsStore.get().value).toMatchObject({ newPerDay: 25, practicePerDay: 5 })
    expect(settingsStore.get().value.minutesPerDay).toBeUndefined()
  })

  it('minutes he picked on the new phone before signing in stand, unless the account has settings of its own', async () => {
    theirs()
    await newPhone({ minutesPerDay: 20 })
    expect(settingsStore.get().value.minutesPerDay).toBe(20)
    expect(server.settings?.value.minutesPerDay).toBe(20)
  })

  it('amount by amount: what he didn’t touch on the new phone is the account’s, what he picked here stays', async () => {
    theirs() // from before, nothing ever set there
    await newPhone({ practicePerDay: 3 })
    expect(settingsStore.get().value).toMatchObject({ minutesPerDay: 0, newPerDay: 15, practicePerDay: 3 })

    await useServer()
    theirs()
    await newPhone({ minutesPerDay: 20 })
    expect(settingsStore.get().value).toMatchObject({ minutesPerDay: 20, ...before }) // minutes off again: his old number
  })

  it('a phone taken over from somebody else gets the account’s minutes, though nobody ever set them', async () => {
    server.setSettings({ value: { ...DEFAULT_SETTINGS, ...NEW_PERSON, adult: false }, updatedAt: 0 })
    theirs()
    // Its owner was asked whose answers these are and chose "remove": it joins without another start.
    await wipeLocalData()
    await rebaseOnAccount()
    await setMe({ ...me, id: 'u2' })
    await syncNow()
    expect(settingsStore.get().value).toMatchObject(NEW_PERSON)
  })

  it('the second phone of a new person gets his minutes, whether he ever picked any or not', async () => {
    for (const minutes of [undefined, 30]) {
      await useServer()
      await newPhone(minutes ? { minutesPerDay: minutes } : undefined)
      await answer()
      await syncNow()
      expect(server.settings?.value.minutesPerDay).toBe(minutes ?? 10)
      await newPhone()
      open()
      expect(settingsStore.get().value).toMatchObject({ ...NEW_PERSON, minutesPerDay: minutes ?? 10 })
    }
  })

  it('settings saved by an older app on another phone don’t take the minutes away', async () => {
    updateSettings({ minutesPerDay: 20 })
    await syncNow()
    server.setSettings({ value: { ...DEFAULT_SETTINGS, theme: 'dark' }, updatedAt: Date.now() + 10_000 })
    await syncNow()
    expect(settingsStore.get().value).toMatchObject({ theme: 'dark', minutesPerDay: 20 })
  })
})
