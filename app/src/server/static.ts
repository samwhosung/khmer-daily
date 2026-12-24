import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { type Context, Hono } from 'hono'
import { ART_FILE_WOMAN, artFile, COURSES, type Course, courseForHost, DECK_FILES, originFor } from '../shared/content'
import type { AppEnv } from './http'
import { contentFile, plain, takesBrotli } from './packed'

const IMMUTABLE = 'public, max-age=31536000, immutable'

export const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
  '.map': 'application/json',
}

const notFound = (c: Context<AppEnv>) => c.json({ error: 'Not found' }, 404)

async function fileStat(file: string) {
  try {
    const s = await stat(file)
    return s.isFile() ? { mtimeMs: s.mtimeMs, size: s.size } : null
  } catch {
    return null
  }
}

/** If-None-Match check that tolerates W/ and the "-zstd"/"-gzip" suffix Caddy's `encode` adds. */
export function isFresh(c: Context<AppEnv>, etag: string): boolean {
  const core = (tag: string) => tag.trim().replace(/^W\//, '').replace(/^"|"$/g, '').replace(/-(zstd|gzip|br)$/, '')
  return c.req.header('if-none-match')?.split(',').some((tag) => core(tag) === core(etag)) ?? false
}

/** Single `bytes=` range → [start, end] inclusive; null = whole file; 'bad' = unsatisfiable. */
export function parseRange(header: string | undefined, size: number): [number, number] | null | 'bad' {
  const m = header?.match(/^bytes=(\d*)-(\d*)$/)
  if (!m || (!m[1] && !m[2])) return null
  const [start, end] = m[1]
    ? [Number(m[1]), m[2] ? Math.min(Number(m[2]), size - 1) : size - 1]
    : [Math.max(size - Number(m[2]), 0), size - 1]
  return start <= end && start < size ? [start, end] : 'bad'
}

/** Everything the build puts into content/ beside the audio; what isn't there answers 404. */
const CONTENT_FILES = [...DECK_FILES, ...COURSES.map(artFile), ART_FILE_WOMAN]

/** /content/*: each course's deck and the drawings (revalidated with an ETag, re-read when the file changes) and audio. */
export function contentRoutes(contentDir: string) {
  const r = new Hono<AppEnv>()

  for (const name of CONTENT_FILES) {
    const file = path.join(contentDir, name)
    const load = contentFile(file)
    // Before anyone asks, so the first visitors after a restart hardly wait.
    void fileStat(file).then((s) => s && load(s)).catch((err) => console.error(`${name} can't be read`, err))
    r.get(`/${name}`, async (c) => {
      const s = await fileStat(file)
      if (!s) return c.json({ error: `No ${name.startsWith('art') ? 'drawings' : 'deck'} yet (${name}). Run the build and copy content/ to the server.` }, 404)
      const content = await load(s)
      const { etag, br } = content
      // One ETag for both: phones keep the unpacked file, and deploy.sh compares it with the file's hash.
      const headers = { ETag: etag, 'Cache-Control': 'no-cache', Vary: 'Accept-Encoding' }
      if (isFresh(c, etag)) return c.body(null, 304, headers)
      const small = takesBrotli(c.req.header('accept-encoding')) && (await br)
      if (small) return c.body(small, 200, { ...headers, 'Content-Type': MIME['.json'], 'Content-Encoding': 'br' })
      return c.body(await plain(content), 200, { ...headers, 'Content-Type': MIME['.json'] })
    })
  }

  // Audio names are content hashes (kd-<sha1>.mp3), so they can be cached forever.
  // Range support matters: iOS Safari won't play media from servers without it.
  r.get('/audio/:file', async (c) => {
    const name = c.req.param('file')
    if (!/^[\w-]+\.mp3$/.test(name)) return notFound(c)
    const data = await readFile(path.join(contentDir, 'audio', name)).catch(() => null)
    if (!data) return notFound(c)
    const headers = { 'Content-Type': 'audio/mpeg', 'Cache-Control': IMMUTABLE, 'Accept-Ranges': 'bytes' }
    const range = parseRange(c.req.header('range'), data.byteLength)
    if (range === 'bad') return c.body(null, 416, { ...headers, 'Content-Range': `bytes */${data.byteLength}` })
    if (!range) return c.body(data, 200, headers)
    const [start, end] = range
    return c.body(data.subarray(start, end + 1), 206, {
      ...headers,
      'Content-Range': `bytes ${start}-${end}/${data.byteLength}`,
    })
  })

  r.get('*', notFound)
  return r
}

/** CSP hashes for inline <script>s, so the theme snippet in index.html is allowed and nothing else. */
function inlineScriptHashes(html: string): string[] {
  return [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
    .filter((m) => m[1].trim())
    .map((m) => `sha256-${createHash('sha256').update(m[1]).digest('base64')}`)
}

/** English Daily's page and manifest, made from Khmer Daily's (decisions/0007: one build, two apps). */
const EN_APP = {
  name: 'English Daily',
  description: 'រៀនអង់គ្លេសប្រចាំថ្ងៃ មួយថ្ងៃតែប៉ុន្មាននាទី។',
  /** The card under a link, and the words before the app has loaded (index.html has Khmer Daily's). */
  card: {
    title: 'English Daily: រៀនអង់គ្លេសប្រចាំថ្ងៃ មួយថ្ងៃតែប៉ុន្មាននាទី',
    description: 'ឃ្លាសម្រាប់និយាយជាមួយភ្ញៀវ នៅកន្លែងធ្វើការ និងក្នុងជីវិតប្រចាំថ្ងៃ។ ស្តាប់ និងនិយាយ។ ឥតគិតថ្លៃ មិនបាច់មានគណនី។',
  },
  /** The first run's own words (i18n/people.ts), so nothing changes on screen when the app is there. */
  hello: { line: 'រៀនអង់គ្លេសប្រចាំថ្ងៃ មួយថ្ងៃតែប៉ុន្មាននាទី។', free: 'ឥតគិតថ្លៃ។ មិនបាច់បង្កើតគណនីទេ។' },
  icons: { 'favicon.svg': 'favicon-en.svg', 'pwa-192.png': 'pwa-192-en.png', 'pwa-512.png': 'pwa-512-en.png', 'maskable-512.png': 'maskable-512-en.png', 'apple-touch-icon.png': 'apple-touch-icon-en.png' } as Record<string, string>,
  shortcuts: { Study: 'រៀនឥឡូវ', Phrases: 'ឃ្លា' } as Record<string, string>,
}

export function englishIndex(html: string): string {
  html = html
    .replace('<html lang="en">', '<html lang="km">')
    .replace(/<title>[^<]*/, `<title>${EN_APP.card.title}`)
    .replace(/(name="apple-mobile-web-app-title" content=")[^"]*"/, `$1${EN_APP.name}"`)
    .replace(/(href|src)="\/(favicon\.svg|pwa-192\.png|apple-touch-icon\.png)"/g, (_, attr: string, f: string) => `${attr}="/${EN_APP.icons[f]}"`)
    .replace(/>Khmer Daily<\/p>/, `>${EN_APP.name}</p>`)
    .replace(/(data-hello="(line|free)"[^>]*>)[^<]*/g, (_, tag: string, which: 'line' | 'free') => tag + EN_APP.hello[which])
    // Its page is in Khmer, for people who read Khmer: without this Chrome on Android lays "Translate page?" over it.
    .replace('</head>', '  <meta name="google" content="notranslate" />\n  </head>')
  const { title, description } = EN_APP.card
  const meta = { description, 'og:site_name': EN_APP.name, 'og:title': title, 'og:description': description, 'og:image': '/og-en.png', 'og:locale': 'km_KH' }
  for (const [name, value] of Object.entries(meta)) html = html.replace(new RegExp(`(<meta (?:name|property)="${name}" content=")[^"]*`), `$1${value}`)
  return html
}

/** /help is for people who speak Khmer: its card on Facebook and the words before the app has loaded are, too. The rest is Khmer Daily's page. */
const HELP = {
  title: 'អ្នកចេះខ្មែរមែនទេ? ជួយ Khmer Daily មួយនាទី',
  description: 'ជនបរទេសកំពុងរៀននិយាយខ្មែរ។ ជួយមើលឃ្លាខ្លីៗ 10 ថាគេនិយាយបែបនេះមែនឬអត់។ មិនបាច់មានគណនី។ Do you speak Khmer? Check 10 short phrases.',
  hello: { line: 'ជួយមើលឃ្លាខ្លីៗ 10 ថាគេនិយាយបែបនេះមែនឬអត់។', free: 'មួយនាទីប៉ុណ្ណោះ។ មិនបាច់មានគណនីទេ។' },
}

/** /help?p=…: a friend asks about one phrase. */
const HELP_ONE: typeof HELP = {
  title: 'មិត្តរបស់អ្នកកំពុងរៀនខ្មែរ ហើយសួរអំពីឃ្លាមួយ',
  description: 'ជួយមើលឃ្លាខ្មែរមួយ ថាគេនិយាយបែបនេះមែនឬអត់។ ចុចប៉ុណ្ណោះ មិនបាច់មានគណនីទេ។ Your friend is learning Khmer and asks about one phrase.',
  hello: { line: 'ជួយមើលឃ្លាមួយ ថាគេនិយាយបែបនេះមែនឬអត់។', free: 'ចុចប៉ុណ្ណោះ មិនបាច់មានគណនីទេ។' },
}

export function helpIndex(html: string, one = false): string {
  const words = one ? HELP_ONE : HELP
  html = html
    .replace('<html lang="en">', '<html lang="km">')
    .replace(/<title>[^<]*/, `<title>${words.title}`)
    .replace(/(data-hello="(line|free)"[^>]*>)[^<]*/g, (_, tag: string, which: 'line' | 'free') => tag + words.hello[which])
    .replace('</head>', '  <meta name="google" content="notranslate" />\n  </head>')
  const meta = { description: words.description, 'og:title': words.title, 'og:description': words.description, 'og:locale': 'km_KH' }
  for (const [name, value] of Object.entries(meta)) html = html.replace(new RegExp(`(<meta (?:name|property)="${name}" content=")[^"]*`), `$1${value}`)
  return html
}

export function englishManifest(json: string): string {
  const m = JSON.parse(json) as {
    name: string
    short_name: string
    description: string
    lang: string
    icons?: { src: string }[]
    shortcuts?: { name: string; short_name?: string }[]
  }
  m.name = m.short_name = EN_APP.name
  m.description = EN_APP.description
  m.lang = 'km'
  for (const i of m.icons ?? []) i.src = EN_APP.icons[i.src.replace(/^\//, '')] ?? i.src
  for (const s of m.shortcuts ?? []) s.name = s.short_name = EN_APP.shortcuts[s.short_name ?? ''] ?? s.name
  return JSON.stringify(m)
}

/** Pages that aren't for everyone: a recorder's private link, the admin page. Search engines leave them out. */
const isPrivate = (url: string) => /^\/(record|admin)(\/|$)/.test(url)

/**
 * The built client: hashed /assets/* cached forever, everything else revalidated, SPA fallback.
 * The page and the manifest follow the request's host: en.<domain> gets English Daily's.
 */
export function webApp(webDir: string, origin: string) {
  const root = path.resolve(webDir)
  const html = readFileSync(path.join(root, 'index.html'), 'utf8')
  // Facebook wants the picture's full address.
  const page = (course: Course, h: string) => Buffer.from(h.replace(/(property="og:image" content=")\//, `$1${originFor(course, origin)}/`))
  const pages = { km: page('km', html), en: page('en', englishIndex(html)), help: page('km', helpIndex(html)), helpOne: page('km', helpIndex(html, true)) }
  const manifestFile = path.join(root, 'manifest.webmanifest')
  const manifestJson = existsSync(manifestFile) ? readFileSync(manifestFile, 'utf8') : null
  const manifests = manifestJson ? { km: manifestJson, en: englishManifest(manifestJson) } : null
  const indexHeaders = { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' }

  const handler = async (c: Context<AppEnv>) => {
    let rel: string
    try {
      rel = decodeURIComponent(c.req.path)
    } catch {
      return notFound(c)
    }
    const course = courseForHost((c.req.header('host') ?? '').replace(/:\d+$/, ''))
    if (rel === '/help') return course === 'en' ? c.redirect(`${originFor('km', origin)}/help?app=en`) : c.body(c.req.query('p') ? pages.helpOne : pages.help, 200, indexHeaders)
    if (rel === '/index.html') return c.body(pages[course], 200, indexHeaders)
    if (rel === '/manifest.webmanifest' && manifests)
      return c.body(manifests[course], 200, { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'no-cache' })
    const file = path.join(root, path.normalize(rel))
    const s = file.startsWith(root + path.sep) && !rel.includes('\0') ? await fileStat(file) : null
    if (s) {
      const etag = `W/"${s.size.toString(16)}-${Math.floor(s.mtimeMs).toString(16)}"`
      const headers = {
        'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream',
        'Cache-Control': rel.startsWith('/assets/') ? IMMUTABLE : 'no-cache',
        ETag: etag,
      }
      if (isFresh(c, etag)) return c.body(null, 304, headers)
      return c.body(await readFile(file), 200, headers)
    }
    // Client-side routes (/phrases/x, /study…): navigations and extension-less paths.
    if (!path.extname(rel) || c.req.header('accept')?.includes('text/html')) return c.body(pages[course], 200, isPrivate(rel) ? { ...indexHeaders, 'X-Robots-Tag': 'noindex' } : indexHeaders)
    return notFound(c)
  }

  // All pages share the inline scripts, so one set of CSP hashes covers them.
  return { handler, scriptHashes: inlineScriptHashes(html) }
}
