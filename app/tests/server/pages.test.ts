// @vitest-environment node
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { brotliDecompressSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { setup } from './helpers'

const KM = 'khmer.example.com'
const EN = `en.${KM}`

function folders({ pages = true } = {}) {
  const contentDir = mkdtempSync(path.join(tmpdir(), 'kd-content-'))
  const webDir = mkdtempSync(path.join(tmpdir(), 'kd-web-'))
  writeFileSync(path.join(webDir, 'index.html'), '<!doctype html><title>the app</title>')
  writeFileSync(path.join(webDir, 'robots.txt'), 'User-agent: *\nDisallow: /api/\n')
  if (pages)
    for (const course of ['khmer', 'english']) {
      const dir = path.join(contentDir, 'pages', course)
      mkdirSync(dir, { recursive: true })
      for (const name of ['index', 'food', '404']) writeFileSync(path.join(dir, `${name}.html`), `<link rel="canonical" href="{origin}/${course}"><p>{host} ${course} ${name}</p>`)
      writeFileSync(path.join(dir, 'pages.css'), 'p{}')
      writeFileSync(path.join(dir, 'sitemap.xml'), `<loc>{origin}/${course}/food</loc>`)
    }
  return { contentDir, webDir }
}

function start(dirs = folders(), origin = `https://${KM}`) {
  const { app } = setup({ ...dirs, origin })
  return (url: string, host = KM, headers: Record<string, string> = {}) => app.request(url, { headers: { host, accept: 'text/html', ...headers } })
}

describe('the pages for everybody (deck/publish/pages.py)', () => {
  it('each app has its list and its themes, with its own address filled in', async () => {
    const get = start()
    const page = await get('/khmer/food?fbclid=abc')
    expect(page.status).toBe(200)
    expect(page.headers.get('content-type')).toBe('text/html; charset=utf-8')
    expect(page.headers.get('cache-control')).toBe('public, max-age=600')
    expect(page.headers.get('x-robots-tag')).toBeNull()
    expect(await page.text()).toBe(`<link rel="canonical" href="https://${KM}/khmer"><p>${KM} khmer food</p>`)
    expect(await (await get('/khmer')).text()).toContain('khmer index')
    expect(await (await get('/english', EN)).text()).toContain(`href="https://${EN}/english"><p>${EN} english index`)
  })

  it('one page has one address: the other app’s, capitals and a slash at the end are sent there', async () => {
    const get = start()
    for (const [url, host, to] of [
      ['/english/food?a=1', KM, `https://${EN}/english/food?a=1`],
      ['/khmer', EN, `https://${KM}/khmer`],
      ['/Khmer/Food', KM, '/khmer/food'],
      ['/khmer/', KM, '/khmer'],
      ['/khmer/food/?a=1', KM, '/khmer/food?a=1'],
    ] as const) {
      const res = await get(url, host)
      expect([res.status, res.headers.get('location')], url).toEqual([301, to])
    }
  })

  it('a theme there isn’t: a 404 with the list, and never a file from elsewhere', async () => {
    const get = start()
    for (const url of ['/khmer/nope', '/khmer/index', '/khmer/404', '/khmer/sitemap.xml', '/khmer/..%2f..%2fdeck.json', '/khmer/food/more']) {
      const res = await get(url)
      expect(res.status, url).toBe(404)
      expect(res.headers.get('x-robots-tag')).toBe('noindex')
      expect(await res.text()).toContain('khmer 404')
    }
    // Only the pages: an address of the app that starts the same way is the app's.
    expect(await (await get('/khmer-food')).text()).toContain('the app')
  })

  it('goes out packed, answers 304, and a new version is there without a restart', async () => {
    const dirs = folders()
    const get = start(dirs)
    const packed = await get('/khmer/food', KM, { 'accept-encoding': 'gzip, br' })
    expect(packed.headers.get('content-encoding')).toBe('br')
    expect(brotliDecompressSync(await packed.arrayBuffer()).toString()).toContain('khmer food')
    const etag = packed.headers.get('etag')!
    for (const tag of [etag, etag.replace(/"$/, '-zstd"')]) expect((await get('/khmer/food', KM, { 'if-none-match': tag })).status).toBe(304)
    const file = path.join(dirs.contentDir, 'pages/khmer/food.html')
    writeFileSync(file, 'corrected')
    utimesSync(file, new Date(), new Date(Date.now() + 5000))
    expect(await (await get('/khmer/food', KM, { 'if-none-match': etag })).text()).toBe('corrected')
  })

  it('keeps the style for good only under its fingerprint', async () => {
    const get = start()
    const css = await get(`/khmer/pages.css?v=${createHash('sha1').update('p{}').digest('hex').slice(0, 10)}`)
    expect(css.headers.get('content-type')).toBe('text/css; charset=utf-8')
    expect(css.headers.get('cache-control')).toContain('immutable')
    // Another one's (an upload is under way), or none.
    for (const url of ['/khmer/pages.css?v=0123456789', '/khmer/pages.css?v=', '/khmer/pages.css']) expect((await get(url)).headers.get('cache-control'), url).toBe('no-cache')
  })

  it('robots.txt points to each app’s own sitemap', async () => {
    const get = start()
    for (const [host, folder] of [[KM, 'khmer'], [EN, 'english']] as const) {
      expect(await (await get('/robots.txt', host)).text()).toBe(`User-agent: *\nDisallow: /api/\n\nSitemap: https://${host}/sitemap.xml\n`)
      const map = await get('/sitemap.xml', host)
      expect(map.headers.get('content-type')).toBe('application/xml; charset=utf-8')
      expect(await map.text()).toBe(`<loc>https://${host}/${folder}/food</loc>`)
    }
  })

  it('search engines leave the staging copy out', async () => {
    const get = start(folders(), `https://staging.${KM}`)
    expect((await get('/khmer/food', `staging.${KM}`)).headers.get('x-robots-tag')).toBe('noindex')
  })

  it('without built pages everything is as before', async () => {
    const get = start(folders({ pages: false }))
    expect(await (await get('/khmer/food')).text()).toContain('the app')
    expect(await (await get('/robots.txt')).text()).not.toContain('Sitemap')
  })
})
