import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deck } from './fixtures/deck'

// When the drawings (half a megabyte) are asked for: after the phrases, and for someone new only
// once his first phrase has been heard.
let files: string[]
let signals: AbortSignal[]
/** What the line does with the drawings, and whether the man's deck gets stuck on it. */
let artOk: boolean
let path: string
let seen: boolean
let slowMan: boolean
/** Her own drawings: on their way until this is called, if set. */
let herDrawings: Promise<void> | undefined
const settle = async () => {
  for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r))
}
const drawings = () => files.filter((f) => f.startsWith('art'))

async function open(at: string, { returning = false } = {}) {
  path = at
  seen = returning
  const content = await import('@web/lib/content')
  const intro = await import('@web/lib/intro')
  const art = await import('@web/lib/art')
  const settings = await import('@web/lib/settings')
  return { content, intro, art, settings, kiss: () => art.drawingOf('kiss'), rice: () => art.drawingOf('rice') }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  vi.spyOn(console, 'error').mockImplementation(() => {})
  files = []
  signals = []
  artOk = true
  slowMan = false
  herDrawings = undefined
  vi.resetModules()
  vi.stubGlobal('indexedDB', new IDBFactory()) // a phone that has never been here
  vi.stubGlobal('window', globalThis)
  vi.stubGlobal('addEventListener', vi.fn())
  vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: vi.fn(), documentElement: { dataset: {} }, querySelector: () => null, querySelectorAll: () => [] })
  vi.stubGlobal('location', { get pathname() { return path }, hostname: 'localhost' }) // prettier-ignore
  vi.stubGlobal('localStorage', { getItem: () => (seen ? '1' : null), setItem: () => void (seen = true) })
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '' }))
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      const name = url.replace('/content/', '')
      files.push(name)
      if (init.signal) signals.push(init.signal)
      if (name.startsWith('art')) {
        if (!artOk) throw new TypeError('no connection')
        if (name === 'art-woman.json') {
          await herDrawings
          return Response.json({ version: 'w1', svg: { kiss: 'he kisses her' }, clear: [] })
        }
        return Response.json({ version: 'a1', svg: { kiss: 'she kisses him', rice: 'rice' }, clear: ['kiss', 'rice'] })
      }
      if (name === 'deck.json' && slowMan)
        return new Promise<Response>((_, no) => init.signal!.addEventListener('abort', () => no(new DOMException('dropped', 'AbortError'))))
      return Response.json({ ...deck, version: name, learner: name === 'deck-woman.json' ? 'woman' : undefined })
    }),
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the drawings', () => {
  it('come right after the phrases for someone who has been here before', async () => {
    const { content } = await open('/', { returning: true })
    content.retryDeck()
    await settle()
    expect(files).toEqual(['deck.json', 'art.json'])
  })

  it('wait while someone new is in his first run, and come when it closes', async () => {
    const { content, intro } = await open('/')
    content.startDeck()
    await settle()
    intro.firstRunOpen.set(true)
    // The quick check is a screen of its own: the first run isn't over.
    path = '/level-check'
    intro.firstRunOpen.set(false)
    path = '/'
    intro.firstRunOpen.set(true)
    await settle()
    expect(files).toEqual(['deck.json'])
    intro.markIntroSeen() // Skip
    intro.firstRunOpen.set(false)
    await settle()
    expect(files).toEqual(['deck.json', 'art.json'])
  })

  it('come at once for someone new who opens a friend’s link to a phrase', async () => {
    const { content } = await open('/phrases/how-much')
    content.retryDeck()
    await settle()
    expect(files).toEqual(['deck.json', 'art.json'])
  })

  it('lost on the way: asked for again every 30 seconds, until they are here', async () => {
    artOk = false
    const { art } = await open('/')
    art.startArt()
    await settle()
    expect(drawings()).toHaveLength(1)
    vi.advanceTimersByTime(29_000)
    await settle()
    expect(drawings()).toHaveLength(1)
    vi.advanceTimersByTime(1_000)
    await settle()
    expect(drawings()).toHaveLength(2)
    artOk = true
    vi.advanceTimersByTime(30_000)
    await settle()
    expect(drawings()).toHaveLength(3)
    vi.advanceTimersByTime(300_000)
    await settle()
    expect(drawings()).toHaveLength(3)
  })
})

it('“jaa” stops the man’s deck that is still coming, and gets hers', async () => {
  slowMan = true
  const { content, settings } = await open('/')
  content.startDeck()
  await settle()
  settings.updateSettings({ learner: 'woman' })
  await settle()
  expect(files).toEqual(['deck.json', 'deck-woman.json'])
  expect(signals.map((s) => s.aborted)).toEqual([true, false])
  expect(content.deckStore.get()).toMatchObject({ deck: { version: 'deck-woman.json' }, error: null })
})

describe('a woman’s drawings', () => {
  const asWoman = async () => {
    const app = await open('/', { returning: true })
    app.settings.updateSettings({ learner: 'woman' })
    app.content.startDeck()
    await settle()
    return app
  }

  it('are hers where she has her own, and everyone’s for the rest', async () => {
    const { kiss, rice } = await asWoman()
    expect(files).toEqual(['deck-woman.json', 'art.json', 'art-woman.json'])
    expect([kiss(), rice()]).toEqual(['he kisses her', 'rice'])
  })

  it('count as clear without words only if somebody has looked at hers', async () => {
    const { forWoman } = await import('@web/lib/art')
    const art = { version: 'a', svg: { kiss: 'he', rice: 'rice', hug: 'he' }, clear: ['kiss', 'rice', 'hug'] }
    expect(forWoman(art, { version: 'w', svg: { kiss: 'she', hug: 'she' }, clear: ['hug'] }).clear).toEqual(['rice', 'hug'])
  })

  it('wait for each other: no drawing rather than his', async () => {
    let arrive = () => {}
    herDrawings = new Promise((done) => (arrive = done))
    const { kiss, rice } = await asWoman()
    expect([kiss(), rice()]).toEqual([undefined, undefined])
    arrive()
    await settle()
    expect([kiss(), rice()]).toEqual(['he kisses her', 'rice'])
  })

  it('change with the deck, there and back, without asking twice for what is here', async () => {
    const { content, settings, kiss } = await open('/', { returning: true })
    content.startDeck()
    await settle()
    expect(kiss()).toBe('she kisses him')
    expect(drawings()).toEqual(['art.json'])
    settings.updateSettings({ learner: 'woman' })
    await settle()
    expect(content.deckStore.get().deck?.learner).toBe('woman')
    expect(kiss()).toBe('he kisses her')
    settings.updateSettings({ learner: 'man' })
    await settle()
    expect(kiss()).toBe('she kisses him')
  })

  it('are there without a connection the next time', async () => {
    await asWoman()
    vi.resetModules()
    vi.mocked(fetch).mockRejectedValue(new TypeError('no connection'))
    const { content, kiss, rice } = await open('/', { returning: true })
    content.startDeck()
    await settle()
    expect(content.deckStore.get().deck?.learner).toBe('woman')
    expect([kiss(), rice()]).toEqual(['he kisses her', 'rice'])
  })
})
