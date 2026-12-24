// @vitest-environment node
import { mkdtempSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { brotliDecompressSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { cardChecker } from '../../src/server/decks'
import { contentFile, plain, takesBrotli } from '../../src/server/packed'
import { setup, type App } from './helpers'

const FILES = ['deck.json', 'deck-woman.json', 'deck-en.json', 'art.json', 'art-woman.json', 'art-en.json']
const CHROME = 'gzip, deflate, br, zstd'
const deck = (version: string) => JSON.stringify({ version, notes: Array.from({ length: 400 }, (_, i) => ({ id: `n${i}`, dir: 'LS', km: 'សួស្តី' })) })

function content(files = FILES) {
  const dir = mkdtempSync(path.join(tmpdir(), 'kd-packed-'))
  for (const f of files) writeFileSync(path.join(dir, f), deck(f))
  return dir
}
const get = (app: App, name: string, headers: Record<string, string> = { 'accept-encoding': CHROME }) => app.request(`/content/${name}`, { headers })
/** The small copy, also for whoever asks before it's ready: they wait instead of having Caddy pack one for each. */
async function packed(app: App, name: string) {
  const res = await get(app, name)
  expect(res.headers.get('content-encoding')).toBe('br')
  return res
}
const unpack = async (res: Response) => brotliDecompressSync(Buffer.from(await res.arrayBuffer())).toString()

describe('phrases and drawings, packed once', () => {
  it.each(FILES)('%s: small for who takes brotli, plain for the rest, one ETag for both', async (name) => {
    const { app } = setup({ contentDir: content() })
    const small = await packed(app, name)
    expect(small.headers.get('vary')).toBe('Accept-Encoding')
    expect(small.headers.get('content-type')).toBe('application/json; charset=utf-8')
    expect(await unpack(small)).toBe(deck(name))

    for (const headers of [{}, { 'accept-encoding': 'gzip, deflate' }, { 'accept-encoding': 'gzip, br;q=0' }] as Record<string, string>[]) {
      const plain = await get(app, name, headers)
      expect(plain.headers.get('content-encoding')).toBeNull()
      expect(plain.headers.get('vary')).toBe('Accept-Encoding')
      expect(plain.headers.get('etag')).toBe(small.headers.get('etag'))
      expect(await plain.text()).toBe(deck(name))
    }
  })

  it('a phone that has the file still gets "unchanged", also with a tag Caddy or a browser has altered', async () => {
    const { app } = setup({ contentDir: content() })
    const etag = (await packed(app, 'deck.json')).headers.get('etag')!
    for (const tag of [etag, `W/${etag}`, etag.replace(/"$/, '-zstd"'), etag.replace(/"$/, '-gzip"')]) {
      const res = await get(app, 'deck.json', { 'accept-encoding': CHROME, 'if-none-match': tag })
      expect(res.status).toBe(304)
      expect(res.headers.get('vary')).toBe('Accept-Encoding')
      expect(await res.text()).toBe('')
    }
  })

  it('a new version is packed again, never the old one', async () => {
    const contentDir = content()
    const { app } = setup({ contentDir })
    const before = (await packed(app, 'deck.json')).headers.get('etag')
    const file = path.join(contentDir, 'deck.json')
    writeFileSync(file, deck('v2'))
    utimesSync(file, new Date(), new Date(Date.now() + 5000))
    const first = await packed(app, 'deck.json')
    expect(first.headers.get('etag')).not.toBe(before)
    expect(await unpack(first)).toBe(deck('v2'))
  })

  it('a file that arrives later needs no restart', async () => {
    const contentDir = content(['deck.json'])
    const { app } = setup({ contentDir })
    const none = await get(app, 'art-woman.json')
    expect(none.status).toBe(404)
    expect((await none.json()).error).toMatch(/No drawings yet/)
    writeFileSync(path.join(contentDir, 'art-woman.json'), deck('w'))
    expect(await unpack(await packed(app, 'art-woman.json'))).toBe(deck('w'))
  })

  it('is read once for everybody who asks at the same moment', async () => {
    const file = path.join(content(), 'deck.json')
    const { mtimeMs, size } = statSync(file)
    const load = contentFile(file)
    const all = Array.from({ length: 40 }, () => load({ mtimeMs, size }))
    expect(new Set(all).size).toBe(1)
    expect(new Set(await Promise.all(all)).size).toBe(1)
  })

  it('replaced before its turn: whoever asked for it gets the plain one', async () => {
    const file = path.join(content(), 'deck.json')
    const { mtimeMs, size } = statSync(file)
    const load = contentFile(file)
    const old = load({ mtimeMs, size })
    const next = load({ mtimeMs: mtimeMs + 1, size })
    expect(await (await old).br).toBeUndefined()
    expect(brotliDecompressSync((await (await next).br)!).toString()).toBe(deck('deck.json'))
  })

  it('keeps only the packed one in memory, and unpacks it for whoever needs the plain one', async () => {
    const file = path.join(content(), 'deck.json')
    const loaded = await contentFile(file)(statSync(file))
    await loaded.br
    expect(loaded.body).toBeUndefined()
    writeFileSync(file, deck('v2')) // the next version is being uploaded: this one still goes with its own ETag
    const [one, two] = await Promise.all([plain(loaded), plain(loaded)])
    expect(Buffer.from(one).toString()).toBe(deck('deck.json'))
    expect(two).toBe(one) // not megabytes for each of a crowd
    expect(loaded.unpacking).toBeUndefined()
  })

  it('a failed read is not remembered', async () => {
    const file = path.join(content(), 'deck.json')
    const v = statSync(file)
    const load = contentFile(file)
    rmSync(file)
    await expect(load(v)).rejects.toThrow(/ENOENT/)
    writeFileSync(file, deck('back'))
    expect(Buffer.from(await plain(await load(v))).toString()).toBe(deck('back'))
  })
})

it('takesBrotli', () => {
  for (const yes of ['br', CHROME, 'gzip, br;q=0.8', 'gzip,BR ; q=1.0']) expect(takesBrotli(yes), yes).toBe(true)
  for (const no of [undefined, '', '*', 'gzip', 'brr, x-br', 'br;q=0', 'gzip, br; q=0.00 ']) expect(takesBrotli(no), no).toBe(false)
})

it('the decks behind the card check: many at once, and a broken file is tried again', async () => {
  const contentDir = content(['deck.json'])
  const checks = await Promise.all(Array.from({ length: 20 }, () => cardChecker(contentDir)))
  expect(checks.every((inDeck) => inDeck('n1:listen') && !inDeck('nope:listen'))).toBe(true)

  const file = path.join(contentDir, 'deck-en.json')
  writeFileSync(file, '{ half')
  await expect(cardChecker(contentDir)).rejects.toThrow()
  const { atime, mtime } = statSync(file)
  writeFileSync(file, JSON.stringify({ notes: [{ id: 'en-a', dir: 'L' }] }))
  utimesSync(file, atime, mtime)
  expect((await cardChecker(contentDir))('en-a:listen')).toBe(true)
})
