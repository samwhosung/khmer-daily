// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { ConfigError, loadConfig } from '../../src/server/config'
import { Browser, ORIGIN, setup, signUp } from './helpers'

describe('CSRF guard', () => {
  it('rejects mutating requests from another origin or without an Origin', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    const evil = await browser.fetch('POST', '/api/sync', { since: 0, events: [] }, { origin: 'https://evil.example' })
    expect(evil.status).toBe(403)
    expect(await evil.json()).toEqual({ error: 'Request origin not allowed' })

    const res = await app.request('/api/auth/logout', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: browser.cookie },
      body: '{}',
    })
    expect(res.status).toBe(403)
    expect((await browser.json('GET', '/api/me')).status).toBe(200)
  })

  it('accepts the English app (en.<origin>), and nothing else that merely looks like it', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    const en = ORIGIN.replace('//', '//en.')
    expect((await browser.fetch('POST', '/api/sync', { since: 0, events: [] }, { origin: en })).status).toBe(200)
    for (const origin of ['http://fr.localhost:5173', 'http://en.localhost:5174', 'http://en.localhost.evil.example:5173'])
      expect((await browser.fetch('POST', '/api/sync', { since: 0, events: [] }, { origin })).status).toBe(403)
  })

  it('rejects non-JSON content types (form posts)', async () => {
    const { app } = setup()
    const b = new Browser(app)
    const res = await b.fetch('POST', '/api/auth/login/options', undefined, {
      'content-type': 'application/x-www-form-urlencoded',
    })
    expect(res.status).toBe(415)
    const ok = await b.fetch('POST', '/api/auth/login/options', undefined, { 'content-type': 'application/json; charset=utf-8' })
    expect(ok.status).toBe(200)
  })

  it('DELETE needs the Origin but no body', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    const res = await app.request('/api/check-links/x', { method: 'DELETE', headers: { cookie: browser.cookie } })
    expect(res.status).toBe(403)
    const ok = await app.request('/api/check-links/x', { method: 'DELETE', headers: { cookie: browser.cookie, origin: ORIGIN } })
    expect(ok.status).toBe(404) // got past the guard
  })

  it('GETs are not origin-checked', async () => {
    const { app } = setup()
    expect((await app.request('/api/me')).status).toBe(401)
  })
})

describe('request hygiene', () => {
  it('answers invalid JSON and invalid shapes with 400 { error }', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    const res = await app.request('/api/flags', {
      method: 'POST',
      headers: { origin: ORIGIN, 'content-type': 'application/json', cookie: browser.cookie },
      body: '{nope',
    })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Invalid JSON' })
    const bad = await browser.json('POST', '/api/flags', { id: 'flag-0001', noteId: 'x', kind: 'meh' })
    expect(bad.status).toBe(400)
    expect(bad.body.error).toMatch(/^Invalid request: .*kind/s)
  })

  it('caps body size (1 MB, sync 5 MB)', async () => {
    const { app } = setup()
    const { browser } = await signUp(app)
    const big = { noteId: 'x', kind: 'comment', text: 'a'.repeat(1.1 * 1024 * 1024) }
    expect((await browser.json('POST', '/api/feedback', big)).status).toBe(413)
    const pad = 'x'.repeat(2 * 1024 * 1024)
    const sync = await browser.json('POST', '/api/sync', { since: 0, events: [], pad })
    expect(sync.status).toBe(200) // over 1 MB, under the sync limit; unknown keys are stripped
  })

  it('rate-limits auth endpoints per client IP', async () => {
    const { app } = setup()
    const a = new Browser(app, '198.51.100.7')
    for (let i = 0; i < 120; i++) expect((await a.fetch('POST', '/api/auth/login/options', {})).status).toBe(200)
    const limited = await a.fetch('POST', '/api/auth/login/options', {})
    expect(limited.status).toBe(429)
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0)
    expect((await new Browser(app, '198.51.100.8').fetch('POST', '/api/auth/login/options', {})).status).toBe(200)
  })

  it('unknown API routes are JSON 404s', async () => {
    const { app } = setup()
    expect(await new Browser(app).json('GET', '/api/nope')).toEqual({ status: 404, body: { error: 'Not found' } })
  })
})

describe('headers and health', () => {
  it('sends security headers on every response', async () => {
    const { app } = setup({ origin: 'https://localhost' })
    const res = await app.request('/healthz')
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('ok')
    const csp = res.headers.get('content-security-policy')!
    expect(csp).toContain("default-src 'self'")
    expect(csp).toContain("script-src 'self'")
    expect(csp).toContain("media-src 'self' data: blob:")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('referrer-policy')).toBe('same-origin')
    // Microphone for this origin only ("Say it"); everything else stays off.
    expect(res.headers.get('permissions-policy')).toBe('microphone=(self), camera=(), geolocation=(), payment=()')
    expect(res.headers.get('strict-transport-security')).toBe('max-age=31536000')
  })
})

describe('config', () => {
  const base = { RP_ID: 'example.com', ORIGIN: 'https://example.com' }

  it('applies defaults', () => {
    const c = loadConfig(base, '/srv')
    expect(c).toMatchObject({
      rpId: 'example.com',
      rpName: 'Khmer Daily',
      origin: 'https://example.com',
      maxUsers: 10_000,
      dataDir: '/srv/data',
      contentDir: '/srv/content',
      webDir: null,
      port: 8787,
      production: false,
    })
    expect(loadConfig({ ...base, NODE_ENV: 'production', WEB_DIR: '/opt/web' }).webDir).toBe('/opt/web')
  })

  it('lists every problem at once', () => {
    try {
      loadConfig({ ORIGIN: 'http://evil.example/path', PORT: 'x', MAX_USERS: '0', NODE_ENV: 'production' })
      expect.unreachable()
    } catch (err) {
      expect(err).toBeInstanceOf(ConfigError)
      const { problems } = err as ConfigError
      expect(problems.join('\n')).toMatch(/RP_ID is required/)
      expect(problems.join('\n')).toMatch(/must not have a path/)
      expect(problems.join('\n')).toMatch(/must use https in production/)
      expect(problems.join('\n')).toMatch(/MAX_USERS/)
      expect(problems.join('\n')).toMatch(/PORT/)
    }
  })

  it("requires ORIGIN's host to match RP_ID", () => {
    expect(() => loadConfig({ RP_ID: 'example.com', ORIGIN: 'https://khmer.example.org' })).toThrow(/must equal RP_ID/)
    expect(loadConfig({ RP_ID: 'example.com', ORIGIN: 'https://www.example.com' }).origin).toBe('https://www.example.com')
  })
})
