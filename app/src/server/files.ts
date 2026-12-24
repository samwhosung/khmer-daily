import { open } from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { Hono } from 'hono'
import type { AppEnv } from './http'
import { isFresh, MIME, parseRange } from './static'

/** The phrases as files for everybody (decisions/0023), as deck/publish/export.py names them. People keep these addresses. */
export const FILES: ReadonlySet<string> = new Set([
  ...['say-khmer', 'say-english'].flatMap((app) => [`${app}-phrasebook.pdf`, `${app}-phrases.csv`, `${app}-conversations.csv`, `${app}-words.csv`, `${app}.json`]),
  'drawings.zip',
])

/** /files/<name>, the same at both apps' addresses. A name that isn't one, or isn't built, goes on: pages.ts shows the list of themes. */
export function fileRoutes(contentDir: string, origin: string) {
  const r = new Hono<AppEnv>()
  // As for the pages: search engines should only know the real ones.
  const findable = !new URL(origin).hostname.startsWith('staging.')

  r.get('/:name', async (c, next) => {
    const name = c.req.param('name')
    // What the files were called until 24 December 2026 (decisions/0025).
    const now = name.replace(/^(khmer|english)-daily(?=[-.])/, 'say-$1')
    if (now !== name && FILES.has(now)) return c.redirect(`/files/${now}`, 301)
    const file = FILES.has(name) ? await open(path.join(contentDir, 'files', name)).catch(() => null) : null
    if (!file) return next()
    // Everything about the open file, so an upload in between can't mix two versions.
    const { size, mtimeMs } = await file.stat()
    const etag = `"${size.toString(16)}-${Math.floor(mtimeMs).toString(16)}"`
    const headers: Record<string, string> = {
      ETag: etag,
      // A corrected phrase is in the book within the hour; until then nobody asks twice.
      'Cache-Control': 'public, max-age=3600',
      'Accept-Ranges': 'bytes',
      Vary: 'Accept-Encoding', // Caddy packs the tables
      ...(findable ? {} : { 'X-Robots-Tag': 'noindex' }),
    }
    // The rest of a download that broke off, but only of the same version.
    const ifRange = c.req.header('if-range')
    const range = parseRange(ifRange && ifRange !== etag ? undefined : c.req.header('range'), size)
    const [start, end] = Array.isArray(range) ? range : [0, size - 1]
    const status = isFresh(c, etag) ? 304 : range === 'bad' ? 416 : range ? 206 : 200
    if (status !== 304) headers['Content-Type'] = MIME[path.extname(name)]
    if (status === 206) headers['Content-Range'] = `bytes ${start}-${end}/${size}`
    if (status === 416) headers['Content-Range'] = `bytes */${size}`
    if (status === 200 || status === 206) headers['Content-Length'] = String(end - start + 1)
    // A table opens in Excel; a phone's browser would show it as a wall of text. Books open, to look at and print.
    if (name.endsWith('.csv')) headers['Content-Disposition'] = `attachment; filename="${name}"`
    // Read as it goes out: the server is small, and the biggest file has several megabytes.
    const { signal } = c.req.raw
    if (status === 304 || status === 416 || c.req.method === 'HEAD' || signal.aborted) {
      await file.close()
      return c.body(null, status, headers)
    }
    const stream = file.createReadStream({ start, end })
    // Somebody gives up just before the answer begins: then nobody reads the stream, and the file would stay open.
    signal.addEventListener('abort', () => stream.destroy(), { once: true })
    return c.body(Readable.toWeb(stream) as ReadableStream, status, headers)
  })

  return r
}
