// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Me } from '../../src/shared/api'
import { originFor } from '../../src/shared/content'
import { Browser, fakeAssertion, fakeRegistration, ORIGIN, setup, signUp } from './helpers'

describe('sign-ups', () => {
  it('sign the passkey with the name of the app it was made in', async () => {
    const { app } = setup()
    const nameAt = async (origin: string) => {
      const headers = { origin, 'content-type': 'application/json' }
      const res = await app.request('/api/auth/register/options', { method: 'POST', headers, body: JSON.stringify({ name: 'A' }) })
      return (await res.json()).rp.name
    }
    expect(await nameAt(ORIGIN)).toBe('Khmer Daily')
    expect(await nameAt(originFor('en', ORIGIN))).toBe('English Daily')
  })

  it('are open: no invite code, for the first user or the next', async () => {
    const { app } = setup()
    await expect(signUp(app, 'Sam')).resolves.toBeTruthy()
    await expect(signUp(app, 'Friend')).resolves.toBeTruthy()
  })

  it('stop at MAX_USERS', async () => {
    const { app } = setup({ maxUsers: 2 })
    await signUp(app, 'A')
    await signUp(app, 'B')
    const res = await new Browser(app).json('POST', '/api/auth/register/options', { name: 'C' })
    expect(res).toEqual({ status: 403, body: { error: 'There’s no room for new accounts right now. Your progress stays on this device.' } })
  })

  it('re-check the cap at verify time (two sign-ups racing for the last place)', async () => {
    const { app } = setup({ maxUsers: 1 })
    const a = new Browser(app)
    const b = new Browser(app)
    const optA = await a.json('POST', '/api/auth/register/options', { name: 'A' })
    const optB = await b.json('POST', '/api/auth/register/options', { name: 'B' })
    expect((await a.json('POST', '/api/auth/register/verify', { response: fakeRegistration(optA.body.challenge, 'ca') })).status).toBe(200)
    const late = await b.json('POST', '/api/auth/register/verify', { response: fakeRegistration(optB.body.challenge, 'cb') })
    expect(late.status).toBe(403)
  })

  it('require a name for new users', async () => {
    const { app } = setup()
    const res = await new Browser(app).json('POST', '/api/auth/register/options', {})
    expect(res.status).toBe(400)
  })
})

describe('WebAuthn options', () => {
  it('registration asks for a discoverable credential', async () => {
    const { app } = setup()
    const { body } = await new Browser(app).json('POST', '/api/auth/register/options', { name: 'Sam' })
    expect(body.rp).toEqual({ name: 'Khmer Daily', id: 'localhost' })
    expect(body.user).toMatchObject({ name: 'Sam', displayName: 'Sam' })
    expect(body.user.id).toMatch(/^[\w-]{20,}$/)
    expect(body.challenge).toMatch(/^[\w-]{20,}$/)
    expect(body.authenticatorSelection).toEqual({
      residentKey: 'required',
      requireResidentKey: true,
      userVerification: 'preferred',
    })
    expect(body.attestation).toBe('none')
    expect(body.excludeCredentials).toEqual([])
  })

  it('login has no allowCredentials (the browser picks a passkey)', async () => {
    const { app } = setup()
    const { status, body } = await new Browser(app).json('POST', '/api/auth/login/options', {})
    expect(status).toBe(200)
    expect(body).toMatchObject({ rpId: 'localhost', userVerification: 'preferred' })
    expect(body.allowCredentials ?? []).toEqual([])
  })
})

describe('sign-up, sessions and sign-in', () => {
  it('sign-up creates the user, a labelled passkey and a session cookie', async () => {
    const { app } = setup()
    const b = new Browser(app)
    const opts = await b.json('POST', '/api/auth/register/options', { name: 'Sam' })
    const res = await b.fetch(
      'POST',
      '/api/auth/register/verify',
      { response: fakeRegistration(opts.body.challenge, 'cred-a') },
      { 'user-agent': 'Mozilla/5.0 (Linux; Android 14; Pixel 8)' },
    )
    expect(res.status).toBe(200)
    const cookie = res.headers.get('set-cookie')!
    expect(cookie).toMatch(/^kd_session=[\w-]{43};/)
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('SameSite=Lax')
    expect(cookie).toContain('Path=/')
    expect(cookie).toContain('Max-Age=15552000')
    expect(cookie).not.toContain('Secure') // http origin in tests
    const me = (await res.json()) as Me
    expect(me).toMatchObject({ name: 'Sam', passkeys: [{ id: 'cred-a', label: 'Android' }] })

    expect(await b.json('GET', '/api/me')).toEqual({ status: 200, body: me })
  })

  it('marks the cookie Secure when ORIGIN is https', async () => {
    const { app } = setup({ origin: 'https://localhost' })
    const res = await new Browser(app).fetch('POST', '/api/auth/logout', {}, { origin: 'https://localhost' })
    expect(res.headers.get('set-cookie')).toContain('Secure')
  })

  it('stores only a hash of the session token', async () => {
    const { app, db } = setup()
    const { browser } = await signUp(app)
    const token = browser.cookie.split('=')[1]
    const rows = db.prepare('SELECT token_hash FROM sessions').all() as { token_hash: string }[]
    expect(rows).toHaveLength(1)
    expect(rows[0].token_hash).toMatch(/^[0-9a-f]{64}$/)
    expect(rows[0].token_hash).not.toContain(token)
  })

  it('a challenge can be used only once', async () => {
    const { app } = setup()
    const b = new Browser(app)
    const opts = await b.json('POST', '/api/auth/register/options', { name: 'Sam' })
    const response = fakeRegistration(opts.body.challenge, 'cred-x')
    expect((await b.json('POST', '/api/auth/register/verify', { response })).status).toBe(200)
    expect((await new Browser(app).json('POST', '/api/auth/register/verify', { response })).status).toBe(400)
  })

  it('rejects a response signed over an unknown challenge', async () => {
    const { app } = setup()
    const res = await new Browser(app).json('POST', '/api/auth/register/verify', {
      response: fakeRegistration('made-up-challenge', 'cred-y'),
    })
    expect(res.status).toBe(400)
  })

  it('logout ends the session and clears the cookie', async () => {
    const { app, db } = setup()
    const { browser } = await signUp(app)
    const stale = browser.cookie
    const res = await browser.fetch('POST', '/api/auth/logout', {})
    expect(res.status).toBe(200)
    expect(res.headers.get('set-cookie')).toMatch(/kd_session=;.*Max-Age=0/)
    expect(db.prepare('SELECT COUNT(*) AS n FROM sessions').get()).toEqual({ n: 0 })
    browser.cookie = stale
    expect((await browser.json('GET', '/api/me')).status).toBe(401)
  })

  it('/api/me is 401 without a session', async () => {
    const { app } = setup()
    expect(await new Browser(app).json('GET', '/api/me')).toEqual({ status: 401, body: { error: 'Not signed in' } })
  })

  it('signs in with a discoverable passkey and bumps the counter', async () => {
    const { app, db } = setup()
    const { me, credentialId } = await signUp(app)
    const b = new Browser(app)
    const opts = await b.json('POST', '/api/auth/login/options', {})
    const res = await b.json<Me>('POST', '/api/auth/login/verify', {
      response: fakeAssertion(opts.body.challenge, credentialId, me.id),
    })
    expect(res.status).toBe(200)
    expect(res.body.id).toBe(me.id)
    expect(res.body.passkeys[0].lastUsedAt).toBeTypeOf('number')
    expect(b.cookie).toMatch(/^kd_session=/)
    expect(db.prepare('SELECT counter FROM credentials WHERE id = ?').get(credentialId)).toEqual({ counter: 1 })
  })

  it('rejects unknown passkeys and mismatched user handles', async () => {
    const { app } = setup()
    const { credentialId } = await signUp(app)
    const b = new Browser(app)
    let opts = await b.json('POST', '/api/auth/login/options', {})
    expect((await b.json('POST', '/api/auth/login/verify', { response: fakeAssertion(opts.body.challenge, 'nope') })).status).toBe(401)
    opts = await b.json('POST', '/api/auth/login/options', {})
    const wrongUser = fakeAssertion(opts.body.challenge, credentialId, 'someone-else')
    expect((await b.json('POST', '/api/auth/login/verify', { response: wrongUser })).status).toBe(401)
  })
})

describe('passkey management', () => {
  async function addPasskey(browser: Browser, credentialId: string, label?: string) {
    const opts = await browser.json('POST', '/api/auth/register/options', {})
    return browser.json<Me>('POST', '/api/auth/register/verify', {
      response: fakeRegistration(opts.body.challenge, credentialId),
      ...(label && { label }),
    })
  }

  it('a signed-in user adds a passkey, excluding existing ones', async () => {
    const { app } = setup()
    const { browser, credentialId, me } = await signUp(app)
    const opts = await browser.json('POST', '/api/auth/register/options', {})
    expect(opts.body.user.id).toBe(me.id)
    expect(opts.body.excludeCredentials).toEqual([{ id: credentialId, type: 'public-key', transports: ['internal'] }])
    const res = await browser.json<Me>('POST', '/api/auth/register/verify', {
      response: fakeRegistration(opts.body.challenge, 'phone'),
      label: 'My phone',
    })
    expect(res.status).toBe(200)
    expect(res.body.passkeys.map((p) => p.label)).toEqual(['Passkey', 'My phone'])
  })

  it('an add-passkey challenge only works for the session that asked for it', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    const opts = await browser.json('POST', '/api/auth/register/options', {})
    const res = await new Browser(app).json('POST', '/api/auth/register/verify', {
      response: fakeRegistration(opts.body.challenge, 'sneaky'),
    })
    expect(res.status).toBe(401)
  })

  it('renames, refuses to delete the last passkey, and deletes others', async () => {
    const { app } = setup()
    const { browser, credentialId } = await signUp(app)
    const renamed = await browser.json<Me>('PATCH', `/api/passkeys/${credentialId}`, { label: 'Laptop' })
    expect(renamed.body.passkeys[0].label).toBe('Laptop')

    expect((await browser.json('DELETE', `/api/passkeys/${credentialId}`)).status).toBe(409)
    await addPasskey(browser, 'phone')
    const res = await browser.json<Me>('DELETE', '/api/passkeys/phone')
    expect(res.status).toBe(200)
    expect(res.body.passkeys.map((p) => p.id)).toEqual([credentialId])
  })

  it("can't touch another user's passkeys", async () => {
    const { app } = setup()
    const sam = await signUp(app, 'Sam')
    const friend = await signUp(app, 'Friend')
    await addPasskey(friend.browser, 'friend-2')
    expect((await sam.browser.json('DELETE', '/api/passkeys/friend-2')).status).toBe(404)
    expect((await sam.browser.json('PATCH', '/api/passkeys/friend-2', { label: 'x' })).status).toBe(404)
  })

  it('removing a passkey signs out the sessions created with it', async () => {
    const { app } = setup()
    const { browser, me } = await signUp(app)
    await addPasskey(browser, 'phone')
    const phone = new Browser(app)
    const opts = await phone.json('POST', '/api/auth/login/options', {})
    await phone.json('POST', '/api/auth/login/verify', { response: fakeAssertion(opts.body.challenge, 'phone', me.id) })
    expect((await phone.json('GET', '/api/me')).status).toBe(200)

    await browser.json('DELETE', '/api/passkeys/phone')
    expect((await phone.json('GET', '/api/me')).status).toBe(401)
    expect((await browser.json('GET', '/api/me')).status).toBe(200)
  })
})
