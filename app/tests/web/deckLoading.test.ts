import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Deck } from '@shared/content'
import { deck } from './fixtures/deck'

// The first open on a bad connection: nothing stored yet, and the phrases don't come.
let content: typeof import('@web/lib/content')
let requests: { signal: AbortSignal; answer: (r: Response) => void }[]
const state = () => content.deckStore.get()
const body = JSON.stringify({ ...deck, version: 'v1' } satisfies Deck)
/** Lets the pretend storage and the promises run, without a clock. */
const settle = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r))
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  vi.spyOn(console, 'error').mockImplementation(() => {})
  requests = []
  vi.stubGlobal('window', globalThis)
  vi.stubGlobal('addEventListener', vi.fn())
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: { signal: AbortSignal }) =>
      url.includes('art')
        ? Promise.reject(new TypeError('not now'))
        : new Promise<Response>((answer, fail) => {
            requests.push({ signal: init.signal, answer })
            init.signal.addEventListener('abort', () => fail(new DOMException('dropped', 'AbortError')))
          }),
    ),
  )
  vi.resetModules()
  content = await import('@web/lib/content')
  content.retryDeck()
  await settle()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** An answer whose pieces come when `push` is called. */
function slowly() {
  let ctl!: ReadableStreamDefaultController<Uint8Array>
  const stream = new ReadableStream<Uint8Array>({ start: (c) => void (ctl = c) })
  requests[0].answer(new Response(stream))
  const bytes = new TextEncoder().encode(body)
  return { push: (from: number, to?: number) => ctl.enqueue(bytes.slice(from, to)), end: () => ctl.close() }
}

describe('no phrases after 8 seconds', () => {
  it('says that the connection is slow; Try again drops the stuck request for a new one', async () => {
    vi.advanceTimersByTime(content.SLOW_MS - 1)
    expect(state().slow).toBeFalsy()
    vi.advanceTimersByTime(1)
    expect(state()).toMatchObject({ deck: null, error: null, slow: true })

    content.retryDeck()
    await settle()
    expect(state().slow).toBeFalsy()
    expect(requests[0].signal.aborted).toBe(true)
    expect(requests).toHaveLength(2)
    expect(state().error).toBeNull() // the dropped one is no news

    requests[1].answer(new Response(body))
    await settle()
    expect(state().deck?.version).toBe('v1')
  })

  it('a download that is only slow goes on: Try again doesn’t throw away what has come in', async () => {
    const download = slowly()
    download.push(0, 50)
    vi.advanceTimersByTime(content.SLOW_MS - 1000)
    download.push(50, 100)
    await settle()
    vi.advanceTimersByTime(1000)
    expect(state().slow).toBe(true)

    content.retryDeck()
    await settle()
    expect(state().slow).toBeFalsy()
    expect(requests).toHaveLength(1)
    vi.advanceTimersByTime(content.SLOW_MS)
    expect(state().slow).toBe(true) // and says so again
    download.push(100)
    download.end()
    await settle()
    expect(state()).toEqual({ deck: expect.objectContaining({ version: 'v1' }), error: null })
  })
})
