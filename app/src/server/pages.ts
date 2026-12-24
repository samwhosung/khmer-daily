import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { type Context, Hono } from 'hono'
import { type Course, courseForHost, originFor } from '../shared/content'
import type { AppEnv } from './http'
import { pack, takesBrotli } from './packed'

// The pages for everybody (decisions/0023): deck/publish/pages.py writes them into content/pages/, so they come with the
// phrases and this only hands them out. Whatever isn't built goes on to the app, as before there were any.

const FOLDER: Record<Course, string> = { km: 'khmer', en: 'english' }
const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  xml: 'application/xml; charset=utf-8',
}

interface Page {
  version: string
  etag: string
  /** Kept packed only: all pages together are a tenth of their size that way. */
  br?: Uint8Array<ArrayBuffer>
}

export function pageRoutes(contentDir: string, webDir: string | null, origin: string) {
  const r = new Hono<AppEnv>()
  const root = path.join(contentDir, 'pages')
  const kept = new Map<string, Promise<Page>>()
  /** The copy to try things on has every page a second time: search engines should only know the real one. */
  const findable = !new URL(origin).hostname.startsWith('staging.')

  /** One file of a course, its address filled in; null when there is none. Read again when a new one was uploaded. */
  async function send(c: Context<AppEnv>, course: Course, name: string, cache: string | ((sha1: string) => string), status: 200 | 404 = 200) {
    const file = path.join(root, FOLDER[course], name)
    const s = await stat(file).catch(() => null)
    if (!s) return null
    const here = originFor(course, origin)
    const read = async () => Buffer.from((await readFile(file, 'utf8')).replaceAll('{origin}', here).replaceAll('{host}', new URL(here).host))
    const version = `${s.mtimeMs}-${s.size}`
    let page = await kept.get(file)?.catch(() => undefined)
    if (page?.version !== version) {
      const fresh = read().then(async (body) => ({ version, etag: `"${createHash('sha1').update(body).digest('hex').slice(0, 20)}"`, br: await pack(body, file) }))
      kept.set(file, fresh)
      page = await fresh
    }
    const headers: Record<string, string> = { ETag: page.etag, 'Cache-Control': typeof cache === 'string' ? cache : cache(page.etag.slice(1, -1)), Vary: 'Accept-Encoding' }
    if (status === 404 || !findable) headers['X-Robots-Tag'] = 'noindex'
    // Caddy adds "-gzip" or the like to an ETag when it packs a page itself.
    if (status === 200 && c.req.header('if-none-match')?.includes(page.etag.slice(1, -1))) return c.body(null, 304, headers)
    headers['Content-Type'] = TYPES[name.slice(name.lastIndexOf('.') + 1)]
    if (page.br && takesBrotli(c.req.header('accept-encoding'))) return c.body(page.br, status, { ...headers, 'Content-Encoding': 'br' })
    return c.body(new Uint8Array(await read()), status, headers)
  }

  const courseOf = (c: Context<AppEnv>) => courseForHost((c.req.header('host') ?? '').replace(/:\d+$/, ''))
  // Ten minutes: a corrected phrase is there soon, and going back and forth between two themes asks nobody.
  const FRESH = 'public, max-age=600'

  r.get('*', async (c, next) => {
    // /Khmer/Food from a chat works too.
    const [, folder, slash, name = ''] = /^\/(khmer|english)(?:(\/)(.*))?$/i.exec(c.req.path) ?? []
    if (!folder) return next()
    const course: Course = folder.toLowerCase() === FOLDER.km ? 'km' : 'en'
    if (!existsSync(path.join(root, FOLDER[course], 'index.html'))) return next()
    const file = name.toLowerCase().replace(/\/+$/, '')
    const right = `/${FOLDER[course]}${file && `/${file}`}`
    const { search } = new URL(c.req.url)
    // The other app's pages are at its own address (decisions/0007); and one page has one address.
    if (courseOf(c) !== course) return c.redirect(originFor(course, origin) + right + search, 301)
    if (right !== `/${folder}${slash ?? ''}${name}`) return c.redirect(right + search, 301)
    // The pages ask for these two with their fingerprint (?v=). Kept for good only if it's really that one: while an
    // upload is under way, a new page can still get the old style.
    if (file === 'pages.css' || file === 'pages.js') {
      const v = c.req.query('v')
      return (await send(c, course, file, (sha1) => (v && v.length >= 10 && sha1.startsWith(v) ? 'public, max-age=31536000, immutable' : 'no-cache'))) ?? next()
    }
    const found = !file || (/^[a-z0-9-]+$/.test(file) && file !== 'index' && file !== '404') ? await send(c, course, `${file || 'index'}.html`, FRESH) : null
    return found ?? (await send(c, course, '404.html', 'no-cache', 404)) ?? next()
  })

  // A file to download that isn't there (files.ts): the list too, and never the app.
  r.get('/files/*', async (c) => (await send(c, courseOf(c), '404.html', 'no-cache', 404)) ?? c.json({ error: 'Not found' }, 404))

  r.get('/sitemap.xml', async (c, next) => (await send(c, courseOf(c), 'sitemap.xml', FRESH)) ?? next())

  // Search engines want the list's full address, so it can't stand in the file.
  r.get('/robots.txt', async (c, next) => {
    const course = courseOf(c)
    const rules = webDir ? await readFile(path.join(webDir, 'robots.txt'), 'utf8').catch(() => null) : null
    if (rules === null || !existsSync(path.join(root, FOLDER[course], 'sitemap.xml'))) return next()
    return c.text(`${rules.trimEnd()}\n\nSitemap: ${originFor(course, origin)}/sitemap.xml\n`, 200, { 'Cache-Control': 'no-cache' })
  })

  return r
}
