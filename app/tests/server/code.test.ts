// @vitest-environment node
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it, vi } from 'vitest'
import type { Me, NewCode } from '../../src/shared/api'
import { CODE_LENGTH, readCode, showCode, tidyCode } from '../../src/shared/code'
import { openDb } from '../../src/server/db'
import { refusedSignups } from '../../src/server/overview'
import { NEW_ACCOUNTS_PER_HOUR, WRONG_CODES } from '../../src/server/routes/auth'
import { addressKey } from '../../src/server/security'
import { Browser, fakeAssertion, fakeRegistration, ORIGIN, setup, signUp } from './helpers'

/** A new account with a code and no passkey. */
async function signUpWithCode(app: ReturnType<typeof setup>['app'], name = 'Dara', browser = new Browser(app)) {
  const { status, body } = await browser.json<NewCode>('POST', '/api/auth/register/code', { name })
  expect(status).toBe(200)
  return { browser, me: body.me, code: body.code }
}
const signInWith = async (app: ReturnType<typeof setup>['app'], code: string, browser = new Browser(app)) => ({
  browser,
  ...(await browser.json<Me>('POST', '/api/auth/login/code', { code })),
})
const answer = (id: string) => ({ id, cardId: 'hello:listen', kind: 'review', rating: 3, at: Date.now(), deviceId: 'phone-1' })

describe('typing a backup code', () => {
  const code = '7123456789012345'
  it('shows it in fours', () => {
    expect(showCode(code)).toBe('7123 4567 8901 2345')
    expect(showCode('71234')).toBe('7123 4')
  })

  it.each([
    ['7123 4567 8901 2345'],
    ['7123-4567-8901-2345'],
    ['7123 – 4567 – 8901 – 2345 '],
    ['៧១២៣ ៤៥៦៧ ៨៩០១ ២៣៤៥'],
    ['Khmer Daily backup code: 7123 4567 8901 2345\nKeep it to yourself.\nTo use it: open example.com, tap “Sign in” and paste this.'],
  ])('reads %j', (text) => expect(readCode(text)).toBe(code))

  it.each([[''], ['7123 4567 8901 234'], ['7123 4567 8901 23456'], ['hello']])('doesn’t read %j', (text) => expect(readCode(text)).toBeNull())

  it('tidies what is typed, and leaves other text alone', () => {
    expect(tidyCode('71234')).toBe('7123 4')
    expect(tidyCode('៧១២៣៤')).toBe('7123 4')
    expect(tidyCode('my code is')).toBe('my code is')
    expect(tidyCode(`code: ${code}`)).toBe(showCode(code))
  })
})

describe('backup codes', () => {
  it('make an account without a passkey, and let its owner in on another phone', async () => {
    const { app } = setup()
    const { me, code, browser } = await signUpWithCode(app)
    expect(code).toMatch(new RegExp(`^[01789]\\d{${CODE_LENGTH - 1}}$`))
    expect(me).toMatchObject({ name: 'Dara', passkeys: [], code: { createdAt: expect.any(Number) } })
    expect((await browser.json<Me>('GET', '/api/me')).body).toEqual(me)

    const phone = await signInWith(app, showCode(code))
    expect(phone.status).toBe(200)
    expect(phone.body.id).toBe(me.id)
    expect((await phone.browser.json('GET', '/api/me')).status).toBe(200)
  })

  it('keep only a hash on the server', async () => {
    const { app, db } = setup()
    const { code } = await signUpWithCode(app)
    const rows = db.prepare('SELECT * FROM credentials').all() as Record<string, unknown>[]
    expect(rows).toHaveLength(1)
    expect(rows[0].id).toMatch(/^code-[\w-]{43}$/)
    expect(JSON.stringify(rows)).not.toContain(code)
  })

  it('answer every wrong code the same way', async () => {
    const { app } = setup()
    const { code } = await signUpWithCode(app)
    const off = code.slice(0, 15) + ((Number(code[15]) + 1) % 10)
    for (const wrong of [off, '123', 'x', '']) {
      expect(await new Browser(app).json('POST', '/api/auth/login/code', { code: wrong })).toEqual({
        status: 401,
        body: { error: 'That code doesn’t match an account. Check the digits.' },
      })
    }
  })

  it('a new one stops the old one and signs out the phones that came in with it, not the one asking or those with a passkey', async () => {
    const { app } = setup()
    const { browser: passkeyPhone, me } = await signUp(app)
    expect(me.code).toBeNull()
    const first = await passkeyPhone.json<NewCode>('POST', '/api/auth/code', {})
    const lost = await signInWith(app, first.body.code)
    const mine = await signInWith(app, first.body.code)

    const second = await mine.browser.json<NewCode>('POST', '/api/auth/code', {})
    expect(second.body.code).not.toBe(first.body.code)
    expect((await signInWith(app, first.body.code)).status).toBe(401)
    expect((await signInWith(app, second.body.code)).status).toBe(200)
    const alive = async (b: Browser) => (await b.json('GET', '/api/me')).status
    expect([await alive(lost.browser), await alive(mine.browser), await alive(passkeyPhone)]).toEqual([401, 200, 200])

    // The one asking hangs on the new code now: the next one signs it out.
    await passkeyPhone.json('POST', '/api/auth/code', {})
    expect(await alive(mine.browser)).toBe(401)
  })

  it('need a login to be made anew', async () => {
    const { app } = setup()
    expect((await new Browser(app).json('POST', '/api/auth/code', {})).status).toBe(401)
  })

  it('stay out of the passkeys: not listed, renamed, removed or offered to the browser', async () => {
    const { app, db } = setup()
    const { browser, credentialId } = await signUp(app)
    await browser.json('POST', '/api/auth/code', {})
    const { id } = db.prepare("SELECT id FROM credentials WHERE id LIKE 'code-%'").get() as { id: string }
    expect((await browser.json<Me>('GET', '/api/me')).body.passkeys.map((p) => p.id)).toEqual([credentialId])
    expect((await browser.json('PATCH', `/api/passkeys/${id}`, { label: 'x' })).status).toBe(404)
    expect((await browser.json('DELETE', `/api/passkeys/${id}`)).status).toBe(404)
    const options = await browser.json('POST', '/api/auth/register/options', {})
    expect(options.body.excludeCredentials.map((c: { id: string }) => c.id)).toEqual([credentialId])

    // Nor can its row be used as if it were a passkey.
    const login = await browser.json('POST', '/api/auth/login/options', {})
    expect((await browser.json('POST', '/api/auth/login/verify', { response: fakeAssertion(login.body.challenge, id) })).status).toBe(401)
  })

  it('are a way back in: the last passkey can go, and this browser stays signed in', async () => {
    const { app } = setup()
    const { browser, credentialId } = await signUp(app)
    expect((await browser.json('DELETE', `/api/passkeys/${credentialId}`)).status).toBe(409)
    await browser.json('POST', '/api/auth/code', {})
    const res = await browser.json<Me>('DELETE', `/api/passkeys/${credentialId}`)
    expect(res.body.passkeys).toEqual([])
    expect((await browser.json('GET', '/api/me')).status).toBe(200)
  })

  it('an account made with one can add a passkey', async () => {
    const { app } = setup()
    const { browser, me } = await signUpWithCode(app)
    const options = await browser.json('POST', '/api/auth/register/options', {})
    const res = await browser.json<Me>('POST', '/api/auth/register/verify', { response: fakeRegistration(options.body.challenge, 'later') })
    expect(res.body).toMatchObject({ id: me.id, passkeys: [{ id: 'later' }] })
  })
})

describe('a new name is a new account', () => {
  it('also where somebody’s old login is still alive, which ends', async () => {
    const { app } = setup()
    const old = await signUp(app, 'Sister')
    const oldCookie = old.browser.cookie
    const brother = await signUp(app, 'Brother', old.browser)
    expect(brother.me).toMatchObject({ name: 'Brother' })
    expect(brother.me.id).not.toBe(old.me.id)
    const stale = new Browser(app)
    stale.cookie = oldCookie
    expect((await stale.json('GET', '/api/me')).status).toBe(401)

    const byCode = await signUpWithCode(app, 'Cousin', brother.browser)
    expect(byCode.me.passkeys).toEqual([])
    expect([old.me.id, brother.me.id]).not.toContain(byCode.me.id)
  })
})

describe('room for new accounts', () => {
  const full = { status: 403, body: { error: expect.stringMatching(/no room for new accounts/) } }

  it('ends at MAX_USERS or with the disk nearly full, and says so before asking for a name', async () => {
    const small = setup({ maxUsers: 1 })
    expect((await new Browser(small.app).json('GET', '/api/auth/open')).status).toBe(200)
    await signUpWithCode(small.app)
    expect(await new Browser(small.app).json('GET', '/api/auth/open')).toEqual(full)
    expect(await new Browser(small.app).json('POST', '/api/auth/register/code', { name: 'A' })).toEqual(full)
    expect(refusedSignups(small.db, Date.now())).toBe(2) // for /admin

    const disk = setup({}, { freeDisk: () => 400 * 1024 * 1024 })
    expect(await new Browser(disk.app).json('GET', '/api/auth/open')).toEqual(full)
    expect(await new Browser(disk.app).json('POST', '/api/auth/register/options', { name: 'A' })).toEqual(full)
  })

  it('says so too when the disk is so full that the refusal can’t be counted', async () => {
    const { app, db } = setup({}, { freeDisk: () => 0 })
    db.exec(`CREATE TRIGGER full BEFORE INSERT ON usage_days BEGIN SELECT RAISE(FAIL, 'database or disk is full'); END`)
    expect(await new Browser(app).json('GET', '/api/auth/open')).toEqual(full)
  })
})

describe('many people behind one address', () => {
  it('200 can make accounts within an hour; a script stops soon after', async () => {
    vi.useFakeTimers({ now: Date.now(), toFake: ['Date'] })
    try {
      const { app } = setup({ maxUsers: 10_000 })
      let made = 0
      for (let i = 0; i < NEW_ACCOUNTS_PER_HOUR + 20; i++) {
        const { status } = await new Browser(app).json('POST', '/api/auth/register/code', { name: `N${i}` })
        if (status === 200) made++
        vi.advanceTimersByTime(10_000)
      }
      expect(made).toBe(NEW_ACCOUNTS_PER_HOUR)
      expect(made).toBeGreaterThanOrEqual(200)
      // Another address isn't affected, and neither is signing in from this one.
      expect((await new Browser(app, '198.51.100.9').json('GET', '/api/auth/open')).status).toBe(200)
      expect((await new Browser(app).json('POST', '/api/auth/login/options', {})).status).toBe(200)
    } finally {
      vi.useRealTimers()
    }
  })

  it('only wrong codes count, and the right one waits once there were too many', async () => {
    const { app } = setup()
    const { code } = await signUpWithCode(app, 'Dara', new Browser(app, '192.0.2.1'))
    const at = () => new Browser(app, '192.0.2.77')
    for (let i = 0; i < 5; i++) expect((await signInWith(app, code, at())).status).toBe(200)
    for (let i = 0; i < WRONG_CODES; i++) expect((await signInWith(app, '0'.repeat(16), at())).status).toBe(401)
    expect((await signInWith(app, code, at())).status).toBe(429)
    expect((await signInWith(app, code)).status).toBe(200)
  })

  it('an IPv6 /64 is one address', () => {
    expect(addressKey('2001:db8:1:2:aaaa:bbbb:cccc:1')).toBe(addressKey('2001:0db8:0001:0002::9'))
    expect(addressKey('2001:db8:1:2::1')).not.toBe(addressKey('2001:db8:1:3::1'))
    expect(addressKey('2001:db8::1')).toBe('2001:db8:0:0::/64')
    expect(addressKey('::1')).toBe('0:0:0:0::/64')
    expect(addressKey('::ffff:203.0.113.5')).toBe('203.0.113.5')
    expect(addressKey('203.0.113.5')).toBe('203.0.113.5')
  })
})

describe('DELETE /api/me', () => {
  it('removes the person and everything of theirs; notes on phrases stay without a trace of who', async () => {
    const { app, db } = setup()
    const { browser, me } = await signUp(app)
    const other = await signUpWithCode(app, 'Other', new Browser(app))
    await browser.json('POST', '/api/auth/code', {})
    const settings = { value: { newPerDay: 10 }, updatedAt: 5 }
    await browser.json('POST', '/api/sync', { since: 0, events: [answer('answer-1')], settings })
    await browser.fetch('POST', '/api/sync', { since: 0, events: [], settings }, { origin: ORIGIN.replace('//', '//en.') })
    await other.browser.json('POST', '/api/sync', { since: 0, events: [answer('answer-1')] })
    const flag = (id: string, noteId: string) => browser.fetch('POST', '/api/flags', { id, noteId, kind: 'comment', text: 'hi', suggestion: 'me@example.com', deviceId: 'phone-1', phone: 'iPhone, Safari 18' })
    // Written before he had the account, on the phone his answers came from. And one from somebody else's phone.
    const before = (id: string, deviceId: string) => new Browser(app).fetch('POST', '/api/flags', { id, noteId: 'app', kind: 'comment', text: 'hi', deviceId })
    await before('feedback-0', 'phone-1')
    await before('feedback-9', 'phone-9')
    await flag('feedback-1', 'app')
    await flag('feedback-2', 'en-app')
    await flag('phrase-1', 'hello')

    const cookie = browser.cookie
    expect((await browser.json('DELETE', '/api/me')).status).toBe(200)
    expect(browser.cookie).toBe('')
    browser.cookie = cookie
    expect((await browser.json('GET', '/api/me')).status).toBe(401)

    const count = (table: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`).get(me.id) as { n: number }).n
    for (const table of ['credentials', 'sessions', 'events', 'settings', 'course_settings', 'flags', 'account_days']) expect([table, count(table)]).toEqual([table, 0])
    expect(db.prepare('SELECT id, note_id, text, device_id, user_id, phone FROM flags ORDER BY device_id').all()).toEqual([
      { id: 'phrase-1', note_id: 'hello', text: 'hi', device_id: null, user_id: null, phone: null },
      { id: 'feedback-9', note_id: 'app', text: 'hi', device_id: 'phone-9', user_id: null, phone: null },
    ])
    // Everyone else is untouched.
    expect((await other.browser.json('POST', '/api/sync', { since: 0, events: [] })).body.events).toHaveLength(1)
  })

  it('needs a login', async () => {
    const { app } = setup()
    expect((await new Browser(app).json('DELETE', '/api/me')).status).toBe(401)
  })
})

describe('the passkey dialog', () => {
  it('names the app it was opened from', async () => {
    const { app } = setup()
    const from = async (origin: string) => (await (await new Browser(app).fetch('POST', '/api/auth/register/options', { name: 'Dara' }, { origin })).json()).rp
    expect(await from(ORIGIN)).toEqual({ name: 'Khmer Daily', id: 'localhost' })
    expect(await from(ORIGIN.replace('//', '//en.'))).toEqual({ name: 'English Daily', id: 'localhost' })
  })
})

describe('the database', () => {
  it('overwrites what is deleted', () => {
    const db: DatabaseSync = openDb(':memory:')
    expect(db.prepare('PRAGMA secure_delete').get()).toEqual({ secure_delete: 1 })
  })
})
