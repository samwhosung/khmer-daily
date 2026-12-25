import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Me, StudyEvent } from '@shared/api'
import { accountSheet, closeAccountSheet } from '@web/lib/accountSheet'
import { authErrorMessage, createAccount, deleteAccount, isCanceled, makeCode, signInWithCode, signOut, whoseAnswers, type Whose } from '@web/lib/auth'
import { dropCode, storedCode } from '@web/lib/backupCode'
import { deleteMeta, getMeta, setMeta } from '@web/lib/db'
import { eventLog, loadEvents, recordEvent } from '@web/lib/events'
import { finishLogout } from '@web/lib/logout'
import { acceptSignedOut, session } from '@web/lib/session'
import { syncNow, syncStatus, wipeLocalData } from '@web/lib/sync'
import { unsavedAnswers } from '@web/lib/trouble'

const passkey = vi.hoisted(() => ({ supported: false, create: (): Promise<unknown> => Promise.reject(new Error('no passkey in this test')) }))
vi.mock('@simplewebauthn/browser', async (original) => ({
  ...(await original<typeof import('@simplewebauthn/browser')>()),
  browserSupportsWebAuthn: () => passkey.supported,
  platformAuthenticatorIsAvailable: async () => passkey.supported,
  startRegistration: () => passkey.create(),
}))

/** The server's accounts, as far as the phone can tell. */
function fakeServer() {
  type Account = { me: Me; code: string | null; rows: (StudyEvent & { seq: number })[] }
  const accounts: Account[] = []
  let cookie: Account | null = null
  let online = true
  const calls: string[] = []
  let codes = 0
  const add = (name: string, code: string | null, events: StudyEvent[] = []): Account => {
    const n = accounts.length + 1
    const account: Account = { me: { id: `u${n}`, name, createdAt: n, passkeys: [], code: code ? { createdAt: n } : null }, code, rows: events.map((e, i) => ({ ...e, seq: i + 1 })) }
    accounts.push(account)
    return account
  }
  const newCode = (account: Account) => {
    account.code = String(++codes).padStart(16, '7')
    account.me = { ...account.me, code: { createdAt: Date.now() + Math.random() } }
    return { me: account.me, code: account.code }
  }
  const refuse = (status: number, error: string) => Response.json({ error }, { status })
  const fetch = vi.fn(async (url: string, init: RequestInit = {}) => {
    calls.push(`${init.method ?? 'GET'} ${url}`)
    if (!online) throw new TypeError('Failed to fetch')
    const body = init.body ? JSON.parse(String(init.body)) : {}
    if (url === '/api/auth/logout') return (cookie = null), Response.json({ ok: true })
    if (url === '/api/auth/register/code') return Response.json(newCode((cookie = add(body.name, null))))
    if (url === '/api/auth/register/options') return Response.json({ name: body.name })
    if (url === '/api/auth/register/verify') return Response.json((cookie = add('Passkey', null)).me)
    if (url === '/api/auth/login/code') {
      const found = accounts.find((a) => a.code === body.code)
      return found ? Response.json((cookie = found).me) : refuse(401, 'That code doesn’t match an account.')
    }
    if (!cookie) return refuse(401, 'Not signed in')
    if (url === '/api/auth/code') return Response.json(newCode(cookie))
    if (url === '/api/me' && init.method === 'DELETE') {
      accounts.splice(accounts.indexOf(cookie), 1)
      return (cookie = null), Response.json({ ok: true })
    }
    if (url === '/api/me') return Response.json(cookie.me)
    if (url === '/api/sync') {
      const { rows } = cookie
      for (const e of body.events) if (!rows.some((r) => r.id === e.id)) rows.push({ ...e, seq: rows.length + 1 })
      return Response.json({ cursor: rows.length, events: rows.filter((r) => r.seq > body.since), hasMore: false, settings: null })
    }
    return refuse(404, 'Not found')
  })
  return {
    accounts,
    add,
    calls,
    fetch,
    get cookie() {
      return cookie?.me.name ?? null
    },
    signOutElsewhere: () => (cookie = null),
    connection: (on: boolean) => (online = on),
  }
}

const answer = (id: string): StudyEvent => ({ id, cardId: 'hello:listen', kind: 'review', rating: 3, at: 1000, deviceId: 'other' })
const learn = (cardId: string) => recordEvent({ cardId, kind: 'review', rating: 3 })
const answers = () => eventLog.get().events.map((e) => e.cardId)

/** Answers the question about the answers on this phone, as he would; fails the test if it doesn't come. */
async function decide(whose: Whose) {
  await vi.waitFor(() => expect(whoseAnswers.get()).not.toBeNull())
  const { answers, unsynced, decide } = whoseAnswers.get()!
  decide(whose)
  return { answers, unsynced }
}

let server: ReturnType<typeof fakeServer>
beforeEach(async () => {
  acceptSignedOut()
  await wipeLocalData()
  await Promise.all([deleteMeta('logoutPending'), dropCode()])
  await loadEvents()
  closeAccountSheet()
  Object.assign(passkey, { supported: false })
  server = fakeServer()
  vi.stubGlobal('fetch', server.fetch)
})
afterEach(() => vi.unstubAllGlobals())

describe('a new account', () => {
  it('without passkeys: the code is kept on the phone and on screen, the answers go up', async () => {
    await learn('thanks:listen')
    await createAccount('Dara')
    expect(session.get().me?.name).toBe('Dara')
    expect(accountSheet.get()).toEqual({ show: 'code', fresh: true })
    expect((await storedCode())?.code).toBe(server.accounts[0].code)
    await syncNow()
    expect(server.accounts[0].rows).toHaveLength(1)
  })

  it('gets a code beside its passkey', async () => {
    Object.assign(passkey, { supported: true, create: async () => ({}) })
    await createAccount('Sam')
    expect(server.calls).toContain('POST /api/auth/register/verify')
    expect(session.get().me?.code).toBeTruthy()
    expect((await storedCode())?.code).toBe(server.accounts[0].code)
  })

  it.each(['NotAllowedError', 'SecurityError', 'NotSupportedError'])('a browser that refuses at once (%s) gets a code instead', async (name) => {
    Object.assign(passkey, { supported: true, create: () => Promise.reject(new DOMException('', name)) })
    await createAccount('Dara')
    expect(server.accounts).toHaveLength(1)
    expect(server.calls).toContain('POST /api/auth/register/code')
  })

  it('waits while the phone is too full to keep the way back in', async () => {
    unsavedAnswers.set(true)
    const refused = await createAccount('Dara').catch((e: unknown) => authErrorMessage(e))
    expect(refused).toMatch(/storage may be full/)
    expect(server.accounts).toHaveLength(0)
  })

  it('but a dialog he closed makes no account', async () => {
    const later = () => new Promise((_, no) => setTimeout(() => no(new DOMException('', 'NotAllowedError')), 850))
    Object.assign(passkey, { supported: true, create: later })
    await expect(createAccount('Dara')).rejects.toThrow()
    expect(server.accounts).toHaveLength(0)
  })
})

describe('a phone with another account’s answers', () => {
  beforeEach(async () => {
    await learn('hers:listen')
    await createAccount('Sister')
    await syncNow()
    await signOut()
    await learn('hers-later:listen')
    server.add('Brother', '1111222233334444', [answer('b1')])
  })

  it('asks, and “not mine” leaves them out of the account and off the phone', async () => {
    const signingIn = signInWithCode('1111222233334444')
    expect(await decide('remove')).toEqual({ answers: 2, unsynced: 1 })
    await signingIn
    await syncNow()
    expect(answers()).toEqual(['hello:listen'])
    expect(server.accounts[1].rows).toHaveLength(1)
    expect((await storedCode())?.code).toBe('1111222233334444')
    // Once the sheet closes the app starts again: her session is still in its memory.
    const replace = vi.fn()
    vi.stubGlobal('location', { replace })
    closeAccountSheet()
    closeAccountSheet()
    expect(replace.mock.calls).toEqual([['/']])
  })

  it('“mine” adds them', async () => {
    const signingIn = signInWithCode('1111222233334444')
    await decide('mine')
    await signingIn
    await syncNow()
    expect(server.accounts[1].rows).toHaveLength(3)
    expect(answers()).toHaveLength(3)
  })

  it('closing the question signs in nowhere and changes nothing', async () => {
    const signingIn = signInWithCode('1111222233334444').catch((e) => e)
    await decide('cancel')
    expect(isCanceled(await signingIn)).toBe(true)
    expect(server.cookie).toBeNull()
    expect(session.get().status).toBe('local')
    expect(answers()).toHaveLength(2)
  })

  it('while the question is open, nothing goes to the new account', async () => {
    await signInWithCode(server.accounts[0].code!) // she is signed in (in another tab, say)
    const signingIn = signInWithCode('1111222233334444').catch(() => undefined)
    await vi.waitFor(() => expect(whoseAnswers.get()).not.toBeNull())
    expect(session.get()).toMatchObject({ status: 'local', ended: true })
    expect(await getMeta('logoutPending')).toBe(true) // closed here, the next start ends his login
    await syncNow()
    expect(server.accounts[1].rows).toHaveLength(1)
    await decide('cancel')
    await signingIn
    expect(server.cookie).toBeNull()
    expect(server.accounts[1].rows).toHaveLength(1)
  })

  it('is asked before a new account is made, not after', async () => {
    const creating = createAccount('New')
    await decide('cancel')
    await creating
    expect(server.accounts.map((a) => a.me.name)).toEqual(['Sister', 'Brother'])
  })

  it('no question when she comes back herself', async () => {
    await signInWithCode(server.accounts[0].code!)
    await syncNow()
    expect(server.accounts[0].rows).toHaveLength(2)
  })
})

describe('signing out', () => {
  beforeEach(async () => {
    await learn('thanks:listen')
    await createAccount('Dara')
    await syncNow()
  })

  it('keeps the answers, forgets the code', async () => {
    await signOut()
    expect(answers()).toHaveLength(1)
    expect(await storedCode()).toBeNull()
    // His answers are in the account he left: nothing here says they are only on this phone.
    expect(session.get()).toMatchObject({ status: 'local', me: null, ended: false, left: true })
  })

  it('and remove: nothing about him is left', async () => {
    await setMeta('marks', { start: '2026-12-21', done: ['opened'], pace: '6-10' })
    await signOut({ remove: true })
    expect(answers()).toHaveLength(0)
    for (const key of ['me', 'userId', 'code', 'deviceId', 'marks'] as const) expect(await getMeta(key)).toBeUndefined()
  })

  it('without a connection, the server hears of it later', async () => {
    server.connection(false)
    await signOut({ remove: true })
    expect(server.cookie).toBe('Dara')
    expect(await getMeta('logoutPending')).toBe(true)
    server.connection(true)
    await finishLogout()
    expect(server.cookie).toBeNull()
    expect(await getMeta('logoutPending')).toBeUndefined()
  })

  it('doesn’t wait for a connection that hangs', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      const c = new AbortController()
      setTimeout(() => c.abort(new DOMException('', 'TimeoutError')), ms)
      return c.signal
    })
    try {
      await learn('later:listen')
      vi.stubGlobal('fetch', (_: string, { signal }: RequestInit) => new Promise((_, no) => signal?.addEventListener('abort', () => no(signal.reason))))
      let out = false
      void signOut().then(() => (out = true))
      await vi.waitFor(async () => {
        await vi.advanceTimersByTimeAsync(1000)
        expect(out).toBe(true)
      }, 10_000) // its own steps take most of the usual second
      expect(session.get().status).toBe('local')
      expect(await getMeta('logoutPending')).toBe(true)
      expect(answers()).toHaveLength(2)
      expect(syncStatus.get().status).toBe('syncing')
      await vi.advanceTimersByTimeAsync(90_000) // the sync gives up as well, and there's no account any more
      expect(syncStatus.get().status).toBe('local')
    } finally {
      timeout.mockRestore()
      vi.useRealTimers()
    }
  })

  it('by itself: Today hears of it, the answers and the code stay', async () => {
    server.signOutElsewhere()
    await learn('later:listen')
    await syncNow()
    expect(session.get()).toMatchObject({ status: 'local', ended: true })
    expect(await getMeta('signedOut')).toBe(true)
    expect(answers()).toHaveLength(2)
    expect((await storedCode())?.code).toBe(server.accounts[0].code)
    await signInWithCode((await storedCode())!.code)
    expect(session.get().ended).toBeFalsy()
    await syncNow()
    expect(server.accounts[0].rows).toHaveLength(2)
  })

  it('in the app before December 2026, which made no note of it: this one says so, until he waves it away', async () => {
    const start = async () => {
      vi.resetModules()
      const fresh = await import('@web/lib/session')
      await fresh.loadSession()
      return fresh.session.get()
    }
    await setMeta('me', null) // all that the old app did
    await deleteMeta('signedOut')
    expect(await start()).toMatchObject({ status: 'local', ended: true })
    await setMeta('signedOut', false)
    expect(await start()).toMatchObject({ ended: false, left: true })
    await deleteMeta('userId') // never had one
    await deleteMeta('signedOut')
    expect((await start()).left).toBeFalsy()
  })

  it('a new code replaces the kept one', async () => {
    const before = (await storedCode())!.code
    await makeCode()
    const after = (await storedCode())!.code
    expect(after).toBe(server.accounts[0].code)
    expect(session.get().me?.code?.createdAt).toBe((await storedCode())!.createdAt)
    expect(after).not.toBe(before)
  })

  it('deleting needs the server; without it nothing is lost', async () => {
    server.connection(false)
    await expect(deleteAccount()).rejects.toThrow()
    expect(answers()).toHaveLength(1)
    expect(session.get().status).toBe('signed-in')
    server.connection(true)
    await deleteAccount()
    expect(server.accounts).toHaveLength(0)
    expect(answers()).toHaveLength(0)
  })
})

it('a clock that jumped back never leaves the phone as a negative time', async () => {
  const { durationMs = 0 } = await recordEvent({ cardId: 'thanks:listen', kind: 'review', rating: 3, durationMs: -90_000 })
  expect(durationMs).toBeGreaterThanOrEqual(0)
})
