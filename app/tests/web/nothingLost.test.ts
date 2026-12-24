import 'fake-indexeddb/auto'
import { gzipSync } from 'node:zlib'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fill, phone, Server } from './phones'

let server: Server
beforeEach(() => {
  server = new Server()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** A phone with a fresh account (a backup code, no passkey), synced. */
async function withAccount() {
  const p = await phone(server)
  await p.auth.createAccount('Dara', { passkey: false })
  await p.sync.syncNow()
  return p
}
const users = () => (server.db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n
const opens = async (code: string) => {
  const p = await phone(server)
  await p.auth.signInWithCode(code).catch(() => {})
  return p.session.get().status === 'signed-in'
}

describe('a Home Screen app with nothing but the login', () => {
  /** What an iPhone gives it: Safari's cookie, an empty storage. */
  const homeScreen = async () => {
    const p = await withAccount()
    await p.answer('hello:listen')
    await p.sync.syncNow()
    return phone(server, undefined, p.line.cookie)
  }

  it('that couldn’t ask who he is: it asks at the next start too, and the answers of both are his', async () => {
    let app = await homeScreen()
    app.line.at = () => 'dead'
    await app.auth.refreshMe()
    await app.answer('thanks:listen')
    // Again without a connection, then with one.
    for (const at of ['dead', 'ok'] as const) {
      app = await phone(server, app.idb, app.line.cookie)
      app.line.at = () => at
      await app.auth.refreshMe()
    }
    expect(app.session.get()).toMatchObject({ status: 'signed-in', me: { name: 'Dara' } })
    await app.sync.syncNow()
    expect(app.answers()).toEqual(['hello:listen', 'thanks:listen'])
    expect(server.answers()).toEqual(['hello:listen', 'thanks:listen'])
  })

  it('told once that nobody is signed in, it never asks again after an answer', async () => {
    let app = await phone(server)
    app.line.at = () => 'dead'
    await app.auth.refreshMe()
    await app.answer('hello:listen')
    const asked = []
    for (let start = 0; start < 3; start++) {
      app = await phone(server, app.idb)
      await app.auth.refreshMe()
      asked.push(app.line.sent.filter((r) => r.url === '/api/me').length)
    }
    expect(asked).toEqual([1, 0, 0])
    expect(app.session.get().status).toBe('local')
  })
})

describe('a new backup code', () => {
  it('whose reply is lost: the old one isn’t shown any more, and the next try shows one that works', async () => {
    const p = await withAccount()
    const old = (await p.shownCode())!
    p.line.at = (url) => (url === '/api/auth/code' ? 'reply lost' : 'ok')
    await expect(p.auth.makeCode()).rejects.toThrow()
    expect(await p.shownCode()).toBeNull()
    // Also after the app starts again without a connection.
    p.line.at = () => 'dead'
    const again = await phone(server, p.idb, p.line.cookie)
    expect(await again.shownCode()).toBeNull()
    expect(await opens(old)).toBe(false)

    again.use()
    await again.auth.refreshMe() // the server says it's another one
    expect(await again.shownCode()).toBeNull()
    await again.auth.makeCode()
    const now = (await again.shownCode())!
    expect(await opens(now)).toBe(true)
  })

  it('that never reached the server: the old one is back as soon as the server has said so', async () => {
    const p = await withAccount()
    const old = await p.shownCode()
    p.line.at = () => 'dead'
    await expect(p.auth.makeCode()).rejects.toThrow()
    expect(await p.shownCode()).toBeNull()
    p.line.at = () => 'ok'
    await p.auth.refreshMe()
    expect(await p.shownCode()).toBe(old)
    expect((await (await phone(server, p.idb, p.line.cookie)).code.storedCode())?.unsure).toBeUndefined()
  })

  it('refused by the server: the old one still counts', async () => {
    const p = await withAccount()
    const old = await p.shownCode()
    const { fetch } = globalThis
    vi.stubGlobal('fetch', (url: string, init: RequestInit) => (url === '/api/auth/code' ? Promise.resolve(Response.json({ error: 'Too many requests' }, { status: 429 })) : fetch(url, init)))
    await expect(p.auth.makeCode()).rejects.toThrow()
    expect(await p.shownCode()).toBe(old)
  })

  it('isn’t hidden by what the server said about the account just before', async () => {
    const p = await withAccount()
    const before = p.session.get().me
    const { fetch } = globalThis
    let arrive: (() => void) | undefined
    vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
      url === '/api/me' ? new Promise((done) => (arrive = () => done(Response.json(before)))) : fetch(url, init),
    )
    const asked = p.auth.refreshMe()
    await vi.waitFor(() => expect(arrive).toBeDefined())
    await p.auth.makeCode()
    const now = await p.shownCode()
    arrive!()
    await asked
    expect(await p.shownCode()).toBe(now)
    expect(now).not.toBeNull()
  })

  it('on a phone that is full: none is made; one that fills up this minute still shows it', async () => {
    const p = await withAccount()
    const old = await p.shownCode()
    const full = fill()
    expect(await p.auth.makeCode().catch(p.auth.authErrorMessage)).toMatch(/storage may be full.*try again/)
    expect(await p.shownCode()).toBe(old)
    full.mockRestore()

    let filled: ReturnType<typeof fill> | undefined
    p.line.at = (url) => {
      if (url === '/api/auth/code') filled ??= fill()
      return 'ok'
    }
    expect(await p.auth.makeCode().catch(p.auth.authErrorMessage)).toMatch(/Write the code down now/)
    filled!.mockRestore()
    const now = (await p.shownCode())!
    expect(now).not.toBe(old)
    expect(await opens(now)).toBe(true)
  })
})

describe('an older backup put back on the server', () => {
  it('two phones, one after the other: every answer of both comes back', async () => {
    const a = await withAccount()
    const code = (await a.shownCode())!
    for (const id of ['a1', 'a2']) await a.answer(id)
    await a.sync.syncNow()
    const b = await phone(server)
    await b.auth.signInWithCode(code)
    await b.sync.syncNow()
    const backup = server.backup()

    a.use()
    await a.answer('a3')
    await a.sync.syncNow()
    b.use()
    for (const id of ['b1', 'b2', 'b3', 'b4']) await b.answer(id)
    await b.sync.syncNow()
    server.restore(backup)

    // The first one notices, and studies on until the count is past where the second one was.
    a.use()
    for (const id of ['a4', 'a5', 'a6', 'a7', 'a8']) await a.answer(id)
    await a.sync.syncNow()
    b.use()
    await b.sync.syncNow()
    a.use()
    await a.sync.syncNow()

    const all = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'b1', 'b2', 'b3', 'b4']
    expect(server.answers()).toEqual(all)
    expect(a.answers()).toEqual(all)
    expect(b.answers()).toEqual(all)
    expect(b.unsynced()).toBe(0)
  })

  it('also after the app has started again, and nothing is sent twice when all is well', async () => {
    const a = await withAccount()
    await a.answer('a1')
    await a.sync.syncNow()
    const again = await phone(server, a.idb, a.line.cookie)
    await again.answer('a2')
    await again.sync.syncNow()
    const { body } = again.line.sent.find((r) => r.url === '/api/sync')!
    expect(body).toMatchObject({ since: 1, last: expect.any(String), events: [{ cardId: 'a2' }] })
    expect(again.line.sent.filter((r) => r.url === '/api/sync')).toHaveLength(1)
  })

  it('the settings come back too', async () => {
    const p = await withAccount()
    await p.answer('a1')
    await p.sync.syncNow()
    p.settings.updateSettings({ newPerDay: 10 })
    await p.sync.syncNow()
    const backup = server.backup()
    await new Promise((r) => setTimeout(r, 2))
    p.settings.updateSettings({ newPerDay: 20, topics: ['work'] })
    await p.answer('a2')
    await p.sync.syncNow()
    server.restore(backup)
    await p.sync.syncNow()
    expect(server.settings()).toMatchObject({ newPerDay: 20, topics: ['work'] })
    expect(p.settings.settingsStore.get()).toMatchObject({ value: { newPerDay: 20 }, dirty: false })
  })

  it('the settings come back too when he has answered nothing since that backup', async () => {
    const p = await withAccount()
    await p.answer('a1')
    p.settings.updateSettings({ newPerDay: 10 })
    await p.sync.syncNow()
    const backup = server.backup()
    await new Promise((r) => setTimeout(r, 2))
    p.settings.updateSettings({ newPerDay: 5 })
    await p.sync.syncNow()
    server.restore(backup)
    await p.sync.syncNow() // hears of the older ones
    await p.sync.syncNow()
    expect(server.settings()).toMatchObject({ newPerDay: 5 })
    expect(p.settings.settingsStore.get()).toMatchObject({ value: { newPerDay: 5 }, dirty: false })
    // Then it's quiet again.
    const sent = p.line.sent.length
    await p.sync.syncNow()
    expect(p.line.sent.slice(sent).filter((r) => r.url === '/api/sync')).toEqual([expect.objectContaining({ body: expect.not.objectContaining({ settings: expect.anything() }) })])
  })

  it('from before he had an account: his answers stay on the phone, and a new account takes them', async () => {
    const backup = server.backup()
    const p = await withAccount()
    await p.answer('a1')
    await p.sync.syncNow()
    server.restore(backup)
    await p.answer('a2')
    await p.sync.syncNow()
    expect(p.session.get()).toMatchObject({ status: 'local', ended: true })
    const made = p.auth.createAccount('Dara', { passkey: false })
    await vi.waitFor(() => expect(p.auth.whoseAnswers.get()).toMatchObject({ answers: 2 }))
    p.auth.whoseAnswers.get()!.decide('mine')
    await made
    await p.sync.syncNow()
    expect(server.answers()).toEqual(['a1', 'a2'])
  })

  it('from before a new backup code: it isn’t shown any more, because it opens nothing', async () => {
    const p = await withAccount()
    const backup = server.backup()
    await new Promise((r) => setTimeout(r, 2))
    await p.auth.makeCode()
    server.restore(backup)
    await p.auth.refreshMe()
    expect(p.session.get().status).toBe('signed-in')
    expect(await p.shownCode()).toBeNull()
  })

  it('an answer given while everything is marked for sending again stays on screen', async () => {
    const p = await phone(server)
    await p.events.recordEvents(Array.from({ length: 300 }, (_, i) => ({ cardId: `c${i}`, kind: 'review' as const, rating: 3 as const })))
    const marking = p.events.markAllUnsynced()
    await p.answer('late')
    expect(p.answers()).toContain('late')
    await marking
    expect(p.answers()).toContain('late')
    expect(p.unsynced()).toBe(301)
  })
})

describe('a new account on a phone with a little room left', () => {
  it('isn’t made when his answers wouldn’t fit once more; with room he gets one, with all of them', async () => {
    const p = await phone(server)
    await p.events.recordEvents(Array.from({ length: 100 }, (_, i) => ({ cardId: `c${i}`, kind: 'review' as const, rating: 3 as const })))
    const full = fill(undefined, 10_000)
    expect(await p.auth.createAccount('Dara', { passkey: false }).catch(p.auth.authErrorMessage)).toMatch(/storage may be full/)
    expect(users()).toBe(0)
    full.mockRestore()
    await p.auth.createAccount('Dara', { passkey: false })
    await p.sync.syncNow()
    expect(users()).toBe(1)
    expect(server.answers()).toHaveLength(100)
  })

  it('is found out with bytes that no browser can pack into nothing', async () => {
    await phone(server)
    const put = vi.spyOn(IDBObjectStore.prototype, 'put')
    expect(await (await import('@web/lib/db')).hasRoom(200_000)).toBe(true)
    const [tried] = put.mock.calls[0] as [Uint8Array]
    expect(gzipSync(tried).length).toBeGreaterThan(190_000)
  })

  it('back into the account it already had, he gets with little room too: nothing is written again', async () => {
    const p = await withAccount()
    await p.events.recordEvents(Array.from({ length: 100 }, (_, i) => ({ cardId: `c${i}`, kind: 'review' as const, rating: 3 as const })))
    await p.sync.syncNow()
    const code = (await p.shownCode())!
    await p.auth.signOut()
    fill(undefined, 10_000)
    await p.auth.signInWithCode(code)
    expect(p.session.get()).toMatchObject({ status: 'signed-in', me: { name: 'Dara' } })
    expect(users()).toBe(1)
  })
})

describe('uploads', () => {
  it('go in pieces, and a cut one keeps what has arrived', async () => {
    const p = await withAccount()
    await p.events.recordEvents(Array.from({ length: 1200 }, (_, i) => ({ cardId: `c${i}`, kind: 'review' as const, rating: 3 as const })))
    let n = 0
    p.line.at = (url) => (url === '/api/sync' && ++n > 1 ? 'dead' : 'ok')
    p.line.sent.length = 0
    await p.sync.syncNow()
    expect(p.unsynced()).toBe(700)
    p.line.at = () => 'ok'
    await p.sync.syncNow()
    expect(p.line.sent.filter((r) => r.url === '/api/sync').map((r) => r.body.events!.length)).toEqual([500, 500, 500, 200])
    expect(server.answers()).toHaveLength(1200)
  })

  it('Undo doesn’t take back an answer whose upload arrived without a reply', async () => {
    const p = await withAccount()
    p.line.at = () => 'reply lost'
    const sent = await p.answer('sent', 1)
    await p.sync.syncNow()
    expect(await p.events.undoEvent(sent.id)).toBe(false)
    expect(server.answers()).toEqual(['sent'])
    p.line.at = () => 'ok'
    await p.sync.syncNow()
    expect([p.answers(), p.unsynced()]).toEqual([['sent'], 0])
  })

  it('but it does without a connection, and after a clear no', async () => {
    const p = await withAccount()
    vi.stubGlobal('navigator', { onLine: false })
    p.line.at = () => 'dead'
    const offline = await p.answer('offline')
    await p.sync.syncNow()
    expect(await p.events.undoEvent(offline.id)).toBe(true)
    vi.stubGlobal('navigator', { onLine: true })
    vi.stubGlobal('fetch', async () => Response.json({ error: 'The server is full right now.' }, { status: 507 }))
    const refused = await p.answer('refused')
    await p.sync.syncNow()
    expect(await p.events.undoEvent(refused.id)).toBe(true)
  })
})

describe('two windows of the app on one phone', () => {
  /** A tab left open, and the Home Screen app beside it: one storage and one login, each its own memory. */
  const beside = (p: Awaited<ReturnType<typeof phone>>) => phone(server, p.idb, p.line.cookie)

  it('an account made in the old tab gets the answers of both, and “remove” deletes none that isn’t in it', async () => {
    const tab = await phone(server)
    await tab.answer('tab')
    const app = await beside(tab)
    for (const id of ['app1', 'app2']) await app.answer(id)
    tab.use()
    await tab.auth.createAccount('Dara', { passkey: false })
    await tab.sync.syncNow()
    expect(tab.answers()).toEqual(['app1', 'app2', 'tab'])
    await tab.auth.signOut({ remove: true })
    expect(server.answers()).toEqual(['app1', 'app2', 'tab'])
  })

  it('signing out backs up, or at least counts, what the other one gave offline', async () => {
    const tab = await withAccount()
    const app = await beside(tab)
    app.line.at = () => 'dead'
    await app.answer('app')
    tab.use()
    tab.line.at = () => 'dead'
    await tab.sync.syncBriefly() // as the sheet does when it opens
    expect(tab.unsynced()).toBe(1)
    tab.line.at = () => 'ok'
    await tab.auth.signOut({ remove: true })
    expect(server.answers()).toEqual(['app'])
  })

  it('coming back to a window: what the other one took back is gone, its own stays, and nothing new changes nothing', async () => {
    const tab = await phone(server)
    await tab.answer('stays')
    const app = await beside(tab)
    const wrong = await app.answer('wrong')
    await tab.events.readAgain()
    expect(tab.answers()).toEqual(['stays', 'wrong'])
    await app.events.undoEvent(wrong.id)
    await app.answer('right')
    const full = fill()
    await expect(tab.answer('unsaved')).rejects.toThrow()
    await tab.events.readAgain()
    expect(tab.answers()).toEqual(['right', 'stays', 'unsaved'])
    expect(tab.unsynced()).toBe(3)
    full.mockRestore()
    const before = tab.events.eventLog.get()
    await tab.events.readAgain()
    expect(tab.events.eventLog.get()).toBe(before)
  })
})

describe('coming back to a window that has seen an answer taken back in the other one since', () => {
  it('reads before it uploads: the answer doesn’t come back', async () => {
    const tab = await withAccount()
    const page = Object.assign(new EventTarget(), { visibilityState: 'visible', documentElement: { dataset: {} }, querySelectorAll: () => [] })
    vi.stubGlobal('document', page)
    vi.stubGlobal('window', new EventTarget())
    vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '' }))
    tab.sync.startSync()
    await tab.sync.syncSettled()
    vi.stubGlobal('document', undefined)
    vi.stubGlobal('window', undefined)
    const app = await phone(server, tab.idb, tab.line.cookie)
    const wrong = await app.answer('wrong')
    await tab.events.readAgain()
    expect(tab.unsynced()).toBe(1)
    await app.events.undoEvent(wrong.id)
    await app.answer('right')
    tab.use()
    vi.stubGlobal('document', page)
    const { now } = Date
    vi.spyOn(Date, 'now').mockImplementation(() => now() + 120_000)
    page.dispatchEvent(new Event('visibilitychange'))
    await vi.waitFor(() => expect(server.answers()).not.toEqual([]))
    expect(server.answers()).toEqual(['right'])
    await tab.sync.wipeLocalData() // stops its timers
  })
})

describe('stopped in the middle of a sync, and then a backup put back', () => {
  it('an answer the phone calls sent is one it won’t have to ask about: both are written at once', async () => {
    let p = await withAccount()
    await p.answer('a')
    await p.sync.syncNow()
    const backup = server.backup()
    await p.answer('b')
    // The phone stops the app after the first thing it writes once the reply is there.
    const real = IDBDatabase.prototype.transaction
    let stopped = false
    const spy = vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(function (this: IDBDatabase, ...args) {
      if (stopped) throw new DOMException('stopped', 'AbortError')
      stopped = args[1] === 'readwrite'
      return real.apply(this, args)
    })
    await p.sync.syncNow()
    expect(stopped).toBe(true)
    spy.mockRestore()
    server.restore(backup)
    p = await phone(server, p.idb, p.line.cookie)
    await p.sync.syncNow()
    expect(server.answers()).toEqual(['a', 'b'])
  })
})

describe('a full phone', () => {
  it('with an account: opened again, it shows what the server has, and keeps it once there is room', async () => {
    let p = await withAccount()
    await p.answer('a')
    await p.sync.syncNow()
    const full = fill()
    await expect(p.answer('b')).rejects.toThrow()
    await p.sync.syncNow()
    expect([server.answers(), p.unsynced(), p.sync.syncStatus.get().status]).toEqual([['a', 'b'], 0, 'idle'])
    p = await phone(server, p.idb, p.line.cookie)
    expect(p.answers()).toEqual(['a'])
    await p.sync.syncNow()
    expect(p.answers()).toEqual(['a', 'b'])
    full.mockRestore()
    await p.answer('c')
    p = await phone(server, p.idb, p.line.cookie)
    expect(p.answers()).toEqual(['a', 'b', 'c'])
  })

  it.each([undefined, 'events'])('never keeps a cursor for answers it couldn’t write (full: %s)', async (store) => {
    let p = await withAccount()
    await p.answer('a')
    await p.sync.syncNow()
    const full = fill(store)
    await expect(p.answer('b')).rejects.toThrow()
    await p.sync.syncNow()
    await p.sync.syncNow()
    full.mockRestore()
    p = await phone(server, p.idb, p.line.cookie)
    await p.sync.syncNow()
    expect(p.answers()).toEqual(['a', 'b'])
  })

  it('with room for an answer, but not for the whole history from the server: the answer is kept', async () => {
    let p = await withAccount()
    const other = await phone(server, undefined, p.line.cookie)
    await other.auth.refreshMe()
    await other.answer('theirs')
    await other.sync.syncNow()
    p.use()
    const put = IDBObjectStore.prototype.put
    const full = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args) {
      if ((args[0] as { synced?: boolean }).synced) throw new DOMException('full', 'QuotaExceededError')
      return put.apply(this, args)
    })
    await p.sync.syncNow()
    expect(p.answers()).toEqual(['theirs'])
    await p.answer('his')
    const wrong = await p.answer('wrong')
    await p.events.undoEvent(wrong.id)
    p = await phone(server, p.idb, p.line.cookie)
    expect([p.answers(), p.unsynced()]).toEqual([['his'], 1])
    full.mockRestore()
    await p.sync.syncNow()
    expect([p.answers(), server.answers()]).toEqual([['his', 'theirs'], ['his', 'theirs']])
  })

  it('sends all of a long backlog, not only the first piece', async () => {
    const p = await withAccount()
    await p.events.recordEvents(Array.from({ length: 700 }, (_, i) => ({ cardId: `c${i}`, kind: 'review' as const, rating: 3 as const })))
    fill()
    await p.sync.syncNow()
    expect(server.answers()).toHaveLength(700)
  })

  it('makes no account nobody could open', async () => {
    const p = await phone(server)
    fill()
    expect(await p.auth.createAccount('Dara', { passkey: false }).catch(p.auth.authErrorMessage)).toMatch(/storage may be full/)
    expect(await p.auth.checkRoom().catch(p.auth.authErrorMessage)).toMatch(/storage may be full/)
    expect(users()).toBe(0)
  })

  it('can still sign out, and the server hears of it', async () => {
    const p = await withAccount()
    await p.answer('a1')
    await p.sync.syncNow()
    fill()
    await p.auth.signOut({ remove: true })
    expect(p.session.get().status).toBe('local')
    expect(p.answers()).toEqual([])
    expect((server.db.prepare('SELECT COUNT(*) AS n FROM sessions').get() as { n: number }).n).toBe(0)
  })
})

describe('a flag whose request hangs', () => {
  it('holds up neither making an account nor the answers', async () => {
    const p = await phone(server)
    await p.answer('a1')
    p.line.at = () => 'dead'
    const { sendFlag } = await import('@web/lib/flags')
    expect(await sendFlag({ noteId: 'hello', kind: 'wrong', deckVersion: 'v1' })).toBe(false)
    p.line.at = () => 'ok'
    const { fetch } = globalThis
    const hanging = vi.fn(() => new Promise<Response>(() => {}))
    vi.stubGlobal('fetch', (url: string, init: RequestInit) => (url === '/api/flags' ? hanging() : fetch(url, init)))
    void p.sync.syncNow()
    await vi.waitFor(() => expect(hanging).toHaveBeenCalled())
    await p.auth.createAccount('Dara', { passkey: false })
    expect(await p.shownCode()).not.toBeNull()
    await p.sync.syncNow()
    expect(server.answers()).toEqual(['a1'])
  })
})

describe('an account from before minutes, whose settings nobody ever changed', () => {
  it('gets the minutes this phone wrote down, and then it’s quiet', async () => {
    const p = await withAccount()
    const { DEFAULT_SETTINGS, NEW_PERSON } = await import('@shared/api')
    const old = JSON.stringify({ ...DEFAULT_SETTINGS, adult: false })
    server.db.exec('DELETE FROM settings')
    server.db.prepare('INSERT INTO settings (user_id, json, updated_at) SELECT id, ?, 0 FROM users').run(old)
    p.settings.fillSettings(NEW_PERSON)
    for (let i = 0; i < 3; i++) await p.sync.syncNow()
    const { minutesPerDay } = NEW_PERSON
    expect(server.settings()).toMatchObject({ minutesPerDay, adult: false })
    expect(p.settings.settingsStore.get()).toMatchObject({ value: { minutesPerDay }, dirty: false })
  })
})

describe('signing out while the server doesn’t answer', () => {
  it('isn’t made up for after he has signed in again: that login is a new one', async () => {
    const p = await withAccount()
    const code = (await p.shownCode())!
    p.line.at = (url) => (url === '/api/auth/logout' ? 'dead' : 'ok')
    await p.auth.signOut()
    await p.auth.signInWithCode(code)
    p.line.at = () => 'ok'
    await p.auth.refreshMe() // as the code's sheet does when it opens
    expect(p.line.sent.at(-1)!.url).toBe('/api/me')
    expect(p.session.get().status).toBe('signed-in')
  })
})
