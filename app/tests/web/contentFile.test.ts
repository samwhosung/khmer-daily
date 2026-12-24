import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Deck } from '@shared/content'
import { contentFile } from '@web/lib/contentFile'
import { db } from '@web/lib/db'

const HASH = '0123456789abcdef0123'
const OTHER = 'fedcba98765432100123'
const deck = (version: string) => ({ version, notes: [] }) as unknown as Deck

/** What the server has now. `reads`: how often its answer was read to the end. */
let server: { file: Deck; etag?: string }
let reads: number
/** What each request said it has. */
let asked: (string | null)[]
const file = () => contentFile<Deck>('deck.json', 'current')

beforeEach(async () => {
  await (await db()).clear('deck')
  server = { file: deck('v1'), etag: `"${HASH}"` }
  reads = 0
  asked = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init: RequestInit) => {
      expect(init.cache).toBe('no-store') // or the browser would answer from a copy of its own
      asked.push(new Headers(init.headers).get('if-none-match'))
      if (server.etag && asked.at(-1) === server.etag) return new Response(null, { status: 304, headers: { ETag: server.etag } })
      const res = Response.json(server.file, { headers: server.etag ? { ETag: server.etag } : {} })
      const json = res.json.bind(res)
      return Object.assign(res, { json: () => (reads++, json()) })
    }),
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the deck and the drawings on this device', () => {
  it('a first open shows the server’s file and keeps it', async () => {
    const f = file()
    expect(await f.stored()).toBeUndefined()
    const show = vi.fn()
    await f.refresh(show)
    expect(show).toHaveBeenCalledExactlyOnceWith(server.file)
    expect(await file().stored()).toMatchObject({ version: 'v1' })
  })

  it('says which one it has: unchanged is an empty answer, on the next open too', async () => {
    const f = file()
    await f.refresh(() => {})
    const show = vi.fn()
    await f.refresh(show)
    const next = file()
    await next.stored()
    await next.refresh(show)
    expect(asked).toEqual([null, `"${HASH}"`, `"${HASH}"`])
    expect(show).not.toHaveBeenCalled()
    server = { file: deck('v2'), etag: `"${OTHER}"` }
    await next.refresh(show)
    expect(show).toHaveBeenCalledExactlyOnceWith(server.file)
    await next.refresh(show)
    expect(asked.at(-1)).toBe(`"${OTHER}"`)
    expect(show).toHaveBeenCalledOnce()
  })

  it('an unchanged file isn’t read, shown or stored again, on the next open or later in this one', async () => {
    await file().refresh(() => {})
    const f = file()
    await f.stored()
    const show = vi.fn()
    const put = vi.spyOn(IDBObjectStore.prototype, 'put')
    // The proxy writes the same tag in its own ways.
    for (const etag of [`"${HASH}"`, `"${HASH}-zstd"`, `W/"${HASH}-gzip"`]) {
      server.etag = etag
      await f.refresh(show)
    }
    expect(show).not.toHaveBeenCalled()
    expect(put).not.toHaveBeenCalled()
    expect(reads).toBe(1)
  })

  it('a changed file replaces the copy', async () => {
    const f = file()
    await f.refresh(() => {})
    server = { file: deck('v2'), etag: `"${OTHER}"` }
    const show = vi.fn()
    await f.refresh(show)
    expect(show).toHaveBeenCalledExactlyOnceWith(server.file)
    expect(await file().stored()).toMatchObject({ version: 'v2' })
  })

  it('a copy from an older app (no tag), or a server without tags: read it, never guess', async () => {
    await (await db()).put('deck', deck('v1'), 'current')
    const f = file()
    expect(await f.stored()).toEqual(deck('v1'))
    const show = vi.fn()
    await f.refresh(show)
    server.etag = undefined
    await f.refresh(show)
    await f.refresh(show)
    expect(show).toHaveBeenCalledTimes(3)
  })

  it('no room to keep it: shown all the same, and the next check tries to store it again', async () => {
    const f = file()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    const show = vi.fn()
    await f.refresh(show)
    expect(show).toHaveBeenCalledOnce()
    expect(await file().stored()).toBeUndefined()
    await f.refresh(show)
    expect(put).toHaveBeenCalledTimes(2)
    expect(await file().stored()).toMatchObject({ version: 'v1' })
  })

  it('from one deck to the other and straight back, before the first is stored: he ends on the one he chose', async () => {
    let name = 'deck.json'
    const f = contentFile<Deck>(() => name, 'current')
    let shown: Deck | undefined
    const show = (d: Deck) => void (shown = d)
    await f.refresh(show)
    const mans = server
    name = 'deck-woman.json'
    server = { file: deck('hers'), etag: `"${OTHER}"` }
    const storing = f.refresh(show)
    await vi.waitFor(() => expect(shown?.version).toBe('hers'), { interval: 0 })
    name = 'deck.json'
    server = mans
    expect(asked).toEqual([null, `"${HASH}"`])
    await Promise.all([storing, f.refresh(show)])
    expect(asked.at(-1)).not.toBe(`"${HASH}"`) // stored, but not the one he sees: he needs all of it
    expect(shown?.version).toBe('v1')
    expect(await contentFile<Deck>('deck.json', 'current').stored()).toMatchObject({ version: 'v1' })
  })

  it('no connection: the copy stays, and the caller hears about it', async () => {
    await file().refresh(() => {})
    const f = file()
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('offline'))))
    expect(await f.stored()).toMatchObject({ version: 'v1' })
    await expect(f.refresh(() => {})).rejects.toThrow('offline')
  })
})
