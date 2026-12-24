// @vitest-environment node
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import people from '../../src/web/lib/i18n/people'
import { setup } from './helpers'

function contentFixture() {
  const dir = mkdtempSync(path.join(tmpdir(), 'kd-content-'))
  mkdirSync(path.join(dir, 'audio'))
  writeFileSync(path.join(dir, 'deck.json'), JSON.stringify({ version: 'v1', notes: [] }))
  writeFileSync(path.join(dir, 'audio', 'kd-0123456789ab.mp3'), Buffer.from('ID3-fake-mp3-bytes'))
  writeFileSync(path.join(dir, 'secret.txt'), 'nope')
  return dir
}

const THEME_SNIPPET = "\n      try { document.documentElement.dataset.theme = 'dark' } catch (e) {}\n    "

function webFixture() {
  const dir = mkdtempSync(path.join(tmpdir(), 'kd-web-'))
  mkdirSync(path.join(dir, 'assets'))
  writeFileSync(
    path.join(dir, 'index.html'),
    `<!doctype html><html><head><script>${THEME_SNIPPET}</script>` +
      `<script type="module" src="/assets/index-abc.js"></script></head><body></body></html>`,
  )
  writeFileSync(path.join(dir, 'assets', 'index-abc.js'), 'console.log(1)')
  writeFileSync(path.join(dir, 'sw.js'), 'self.skipWaiting()')
  return dir
}

describe('/content/deck.json', () => {
  it('serves the deck with an ETag and revalidation', async () => {
    const { app } = setup({ contentDir: contentFixture() })
    const res = await app.request('/content/deck.json')
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('application/json; charset=utf-8')
    expect(res.headers.get('cache-control')).toBe('no-cache')
    expect(await res.json()).toEqual({ version: 'v1', notes: [] })
    const etag = res.headers.get('etag')!
    expect(etag).toMatch(/^"[0-9a-f]{20}"$/)

    const again = await app.request('/content/deck.json', { headers: { 'if-none-match': etag } })
    expect(again.status).toBe(304)
    expect(again.headers.get('etag')).toBe(etag)
    // Caddy's `encode` hands the browser a suffixed ETag, which comes back like this:
    const viaCaddy = await app.request('/content/deck.json', { headers: { 'if-none-match': etag.replace(/"$/, '-zstd"') } })
    expect(viaCaddy.status).toBe(304)
  })

  it('picks up a new deck without a restart', async () => {
    const contentDir = contentFixture()
    const { app } = setup({ contentDir })
    const etag = (await app.request('/content/deck.json')).headers.get('etag')!
    const file = path.join(contentDir, 'deck.json')
    writeFileSync(file, JSON.stringify({ version: 'v2', notes: [] }))
    utimesSync(file, new Date(), new Date(Date.now() + 5000))
    const res = await app.request('/content/deck.json', { headers: { 'if-none-match': etag } })
    expect(res.status).toBe(200)
    expect((await res.json()).version).toBe('v2')
  })

  it('serves the English course deck from its own file, cached separately', async () => {
    const contentDir = contentFixture()
    writeFileSync(path.join(contentDir, 'deck-en.json'), JSON.stringify({ version: 'en1', course: 'en', notes: [] }))
    const { app } = setup({ contentDir })
    const km = await app.request('/content/deck.json')
    const en = await app.request('/content/deck-en.json')
    expect((await km.json()).version).toBe('v1')
    expect(await en.json()).toMatchObject({ version: 'en1', course: 'en' })
    expect(en.headers.get('etag')).not.toBe(km.headers.get('etag'))
    expect((await app.request('/content/deck-fr.json')).status).toBe(404)
  })

  it('serves the drawings the same way, with a 404 until there are some', async () => {
    const contentDir = contentFixture()
    const { app } = setup({ contentDir })
    const none = await app.request('/content/art.json')
    expect(none.status).toBe(404)
    expect((await none.json()).error).toMatch(/No drawings yet/)
    writeFileSync(path.join(contentDir, 'art.json'), JSON.stringify({ version: 'a1', svg: {}, clear: [] }))
    const res = await app.request('/content/art.json')
    expect(res.headers.get('cache-control')).toBe('no-cache')
    expect((await res.json()).version).toBe('a1')
    expect((await app.request('/content/art.json', { headers: { 'if-none-match': res.headers.get('etag')! } })).status).toBe(304)

    // English Daily's own file.
    expect((await app.request('/content/art-en.json')).status).toBe(404)
    writeFileSync(path.join(contentDir, 'art-en.json'), JSON.stringify({ version: 'e1', svg: {}, clear: [] }))
    expect((await (await app.request('/content/art-en.json')).json()).version).toBe('e1')
  })

  it('is a 404 with a hint before content exists', async () => {
    const { app } = setup()
    const res = await app.request('/content/deck.json')
    expect(res.status).toBe(404)
    expect((await res.json()).error).toMatch(/No deck yet/)
  })
})

describe('/content/audio', () => {
  it('serves mp3 with immutable caching', async () => {
    const { app } = setup({ contentDir: contentFixture() })
    const res = await app.request('/content/audio/kd-0123456789ab.mp3')
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('audio/mpeg')
    expect(res.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
    expect(res.headers.get('accept-ranges')).toBe('bytes')
    expect(await res.text()).toBe('ID3-fake-mp3-bytes')
  })

  it('supports byte ranges (needed by iOS Safari)', async () => {
    const { app } = setup({ contentDir: contentFixture() })
    const url = '/content/audio/kd-0123456789ab.mp3'
    const part = await app.request(url, { headers: { range: 'bytes=0-2' } })
    expect(part.status).toBe(206)
    expect(part.headers.get('content-range')).toBe('bytes 0-2/18')
    expect(await part.text()).toBe('ID3')
    const tail = await app.request(url, { headers: { range: 'bytes=-5' } })
    expect(await tail.text()).toBe('bytes')
    expect((await app.request(url, { headers: { range: 'bytes=99-' } })).status).toBe(416)
  })

  it.each([
    '/content/audio/..%2Fdeck.json',
    '/content/audio/..%2F..%2F..%2Fetc%2Fpasswd',
    '/content/audio/%2E%2E%2Fsecret.txt',
    '/content/audio/../secret.txt',
    '/content/audio/..%5Csecret.mp3',
    '/content/audio/nope.mp3',
    '/content/secret.txt',
    '/content/audio/',
  ])('refuses %s', async (url) => {
    const { app } = setup({ contentDir: contentFixture() })
    const res = await app.request(url)
    expect(res.status).toBe(404)
    expect(await res.text()).not.toContain('nope')
  })
})

describe('built client (production)', () => {
  it('serves assets, falls back to index.html for app routes, and hashes the inline script into the CSP', async () => {
    const { app } = setup({ webDir: webFixture(), contentDir: contentFixture() })

    const asset = await app.request('/assets/index-abc.js')
    expect(asset.headers.get('content-type')).toBe('text/javascript; charset=utf-8')
    expect(asset.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')

    const sw = await app.request('/sw.js')
    expect(sw.headers.get('cache-control')).toBe('no-cache')
    const etag = sw.headers.get('etag')!
    expect((await app.request('/sw.js', { headers: { 'if-none-match': etag } })).status).toBe(304)

    for (const route of ['/', '/phrases/greet.hello', '/check/abc123']) {
      const res = await app.request(route, { headers: { accept: 'text/html' } })
      expect(res.status).toBe(200)
      expect(res.headers.get('content-type')).toBe('text/html; charset=utf-8')
      expect(await res.text()).toContain('<!doctype html>')
    }

    const hash = createHash('sha256').update(THEME_SNIPPET).digest('base64')
    const csp = (await app.request('/')).headers.get('content-security-policy')!
    expect(csp.split('; ')).toContain(`script-src 'self' 'sha256-${hash}'`)
  })

  it('has a robots.txt that search engines can read, for both apps', async () => {
    const webDir = webFixture()
    copyFileSync(new URL('../../public/robots.txt', import.meta.url), path.join(webDir, 'robots.txt'))
    const { app } = setup({ webDir })
    for (const host of ['example.com', 'en.example.com']) {
      const res = await app.request('/robots.txt', { headers: { host, accept: 'text/html' } })
      expect(res.headers.get('content-type')).toBe('text/plain; charset=utf-8')
      expect(await res.text()).toContain('Disallow: /api/')
    }
  })

  it('keeps recorders’ links and the admin page out of search engines, which have to open a page to hear that', async () => {
    const { app } = setup({ webDir: webFixture() })
    const tag = async (url: string) => (await app.request(url, { headers: { accept: 'text/html' } })).headers.get('x-robots-tag')
    for (const url of ['/record/SECRETSECRET', '/record', '/admin', '/admin/']) expect(await tag(url)).toBe('noindex')
    for (const url of ['/', '/phrases/admin', '/recordings', '/about']) expect(await tag(url)).toBeNull()
    const robots = readFileSync(new URL('../../public/robots.txt', import.meta.url), 'utf8')
    expect(robots).not.toMatch(/^Disallow: \/(record|admin)/m)
  })

  it('does not fall back for missing files, API or content paths, or escape the web root', async () => {
    const { app } = setup({ webDir: webFixture(), contentDir: contentFixture() })
    expect((await app.request('/assets/missing.js')).status).toBe(404)
    expect((await app.request('/api/whatever', { headers: { accept: 'text/html' } })).status).toBe(404)
    expect((await app.request('/content/nope.json', { headers: { accept: 'text/html' } })).status).toBe(404)
    const escaped = await app.request('/..%2F..%2Fetc%2Fpasswd')
    expect(await escaped.text()).not.toContain('root:')
  })
})

describe('two apps from one build (decisions/0007)', () => {
  function appsFixture() {
    const dir = mkdtempSync(path.join(tmpdir(), 'kd-web-'))
    mkdirSync(path.join(dir, 'assets'))
    writeFileSync(
      path.join(dir, 'index.html'),
      '<!doctype html><html lang="en"><head><meta name="apple-mobile-web-app-title" content="Khmer Daily" />' +
        '<link rel="icon" href="/pwa-192.png" type="image/png" sizes="192x192" /><link rel="icon" href="/favicon.svg" type="image/svg+xml" /><link rel="apple-touch-icon" href="/apple-touch-icon.png" />' +
        `<title>Khmer Daily</title><script>${THEME_SNIPPET}</script></head><body></body></html>`,
    )
    writeFileSync(
      path.join(dir, 'manifest.webmanifest'),
      JSON.stringify({
        name: 'Khmer Daily',
        short_name: 'Khmer Daily',
        description: 'Spoken Khmer',
        lang: 'en',
        icons: [{ src: 'pwa-192.png' }, { src: 'maskable-512.png', purpose: 'maskable' }],
        shortcuts: [{ name: 'Study now', short_name: 'Study', url: '/study' }],
      }),
    )
    return dir
  }
  const get = (app: ReturnType<typeof setup>['app'], url: string, host: string) => app.request(url, { headers: { host, accept: 'text/html' } })

  it('en.<domain> gets English Daily: Khmer page language, its own title, icons and manifest', async () => {
    const { app } = setup({ webDir: appsFixture(), contentDir: contentFixture() })
    const km = await (await get(app, '/phrases', 'example.com')).text()
    expect(km).toContain('<html lang="en">')
    expect(km).toContain('<title>Khmer Daily</title>')

    for (const url of ['/', '/study', '/index.html']) {
      const en = await (await get(app, url, 'en.example.com')).text()
      expect(en).toContain('<html lang="km">')
      expect(en).toContain('<title>English Daily: ')
      expect(en).toContain('content="English Daily"')
      expect(en).toContain('href="/favicon-en.svg"')
      expect(en).toContain('href="/pwa-192-en.png"')
      expect(en).toContain('href="/apple-touch-icon-en.png"')
    }

    const manifest = await (await get(app, '/manifest.webmanifest', 'en.example.com:443')).json()
    expect(manifest).toMatchObject({ name: 'English Daily', short_name: 'English Daily', lang: 'km' })
    expect(manifest.icons.map((i: { src: string }) => i.src)).toEqual(['pwa-192-en.png', 'maskable-512-en.png'])
    expect(manifest.shortcuts[0].short_name).not.toBe('Study')
    expect((await (await get(app, '/manifest.webmanifest', 'example.com')).json()).name).toBe('Khmer Daily')
  })

  it('both pages keep the inline script the CSP allows', async () => {
    const { app } = setup({ webDir: appsFixture(), contentDir: contentFixture() })
    const hash = createHash('sha256').update(THEME_SNIPPET).digest('base64')
    for (const host of ['example.com', 'en.example.com']) {
      const res = await get(app, '/', host)
      expect(res.headers.get('content-security-policy')).toContain(`'sha256-${hash}'`)
      expect(await res.text()).toContain(THEME_SNIPPET)
    }
  })
})

describe('the card under a link', () => {
  // The real page: what matters is that the server still finds its places in it.
  const INDEX = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')
  function app() {
    const webDir = mkdtempSync(path.join(tmpdir(), 'kd-web-'))
    writeFileSync(path.join(webDir, 'index.html'), INDEX)
    return setup({ webDir, contentDir: contentFixture(), origin: 'https://example.com' }).app
  }
  const meta = (html: string, name: string) => html.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`))?.[1]
  const page = async (url: string, host = 'example.com') => (await app().request(url, { headers: { host, 'user-agent': 'facebookexternalhit/1.1' } })).text()

  it('each app has its own, with the picture’s full address', async () => {
    const km = await page('/?fbclid=1')
    expect(meta(km, 'og:title')).toMatch(/^Khmer Daily: /)
    expect(meta(km, 'og:image')).toBe('https://example.com/og.png')
    const en = await page('/', 'en.example.com')
    expect(meta(en, 'og:title')).toMatch(/^English Daily: [\u1780-\u17ff]/)
    expect(meta(en, 'og:description')).toMatch(/[\u1780-\u17ff]/)
    expect(meta(en, 'og:image')).toBe('https://en.example.com/og-en.png')
    expect(meta(en, 'og:site_name')).toBe('English Daily')
    // Nothing of the other app left in what people see, before the app has loaded either.
    expect(en.slice(en.indexOf('<body>'))).not.toMatch(/Khmer Daily|Everyday spoken|Free\./)
    // Those are the first run's own words, in both apps.
    for (const [html, t] of [[km, people.en], [en, people.km]] as const) for (const text of [t.what, t.free]) expect(html).toContain(`>${text}</p>`)
    // Chrome on Android would lay "Translate page?" over a Khmer page. Khmer Daily may be translated.
    expect(meta(en, 'google')).toBe('notranslate')
    expect(meta(km, 'google')).toBeUndefined()
  })

  it('every address has the app’s own, a phrase too', async () => {
    const card = (html: string) => ['og:title', 'og:description', 'og:image'].map((name) => meta(html, name))
    for (const host of ['example.com', 'en.example.com']) expect(card(await page('/phrases/how-much', host))).toEqual(card(await page('/', host)))
  })

  it('/help speaks Khmer from the first moment, and lives at Khmer Daily’s address only', async () => {
    const help = await page('/help?p=how-much')
    expect(help).toContain('<html lang="km">')
    for (const name of ['og:title', 'og:description']) expect(meta(help, name)).toMatch(/[\u1780-\u17ff]/)
    expect(meta(help, 'og:image')).toBe('https://example.com/og.png')
    // One phrase that a friend asks about, or ten.
    expect(meta(help, 'og:title')).toMatch(/ឃ្លាមួយ/)
    expect(meta(help, 'og:description')).not.toContain('10')
    expect(meta(await page('/help'), 'og:description')).toContain('10')
    expect(help.slice(help.indexOf('id="what"'))).not.toMatch(/Everyday spoken|Free\./)
    expect((await app().request('/help', { headers: { host: 'example.com' } })).headers.get('content-security-policy')).toContain('sha256-')
    const en = await app().request('/help', { headers: { host: 'en.example.com' } })
    expect([en.status, en.headers.get('location')]).toEqual([302, 'https://example.com/help?app=en'])
  })
})
