import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

/** Just enough of HTMLAudioElement: play() resolves (or rejects when blocked), end() finishes the clip. */
class FakeAudio extends EventTarget {
  static last: FakeAudio
  static blocked = false
  /** 'slow': play() never gets going; 'broken': the clip can't be fetched. */
  static network: 'ok' | 'slow' | 'broken' = 'ok'
  /** Safari: play() on a clip that is already playing resolves, with no 'playing' event. */
  static safari = false
  src = ''
  preload = ''
  currentTime = 0
  paused = true
  ended = false
  plays: string[] = []
  constructor() {
    super()
    FakeAudio.last = this
  }
  play() {
    if (FakeAudio.blocked) return Promise.reject(new DOMException('blocked', 'NotAllowedError'))
    if (FakeAudio.network === 'broken') {
      this.dispatchEvent(new Event('error'))
      return Promise.reject(new DOMException('no supported source', 'NotSupportedError'))
    }
    const already = !this.paused
    this.paused = false
    this.ended = false
    if (FakeAudio.network === 'slow') return new Promise<void>(() => {})
    this.plays.push(this.src.replace('/content/audio/', ''))
    if (!(FakeAudio.safari && already)) this.dispatchEvent(new Event('playing'))
    return Promise.resolve()
  }
  pause() {
    if (this.paused) return
    this.paused = true
    this.dispatchEvent(new Event('pause'))
  }
  /** The clip reaches its end (pause, then ended, like a browser). */
  end() {
    this.paused = true
    this.ended = true
    this.dispatchEvent(new Event('pause'))
    this.dispatchEvent(new Event('ended'))
  }
}

let audio: typeof import('@web/lib/audio')
const el = () => FakeAudio.last
const flush = () => vi.advanceTimersByTimeAsync(0)

beforeAll(async () => {
  vi.stubGlobal('Audio', FakeAudio)
  audio = await import('@web/lib/audio')
})

beforeEach(() => {
  vi.useFakeTimers()
  FakeAudio.blocked = false
  FakeAudio.network = 'ok'
  FakeAudio.safari = false
})

afterEach(() => {
  audio.stopAudio()
  vi.useRealTimers()
})

describe('playSequence', () => {
  it('a call or the lock screen pausing it ends it: no "ended" will come', async () => {
    const done = audio.playSequence(['a.mp3', 'b.mp3'], 'cut')
    await flush()
    el().pause()
    await expect(done).resolves.toBe(false)
    expect(audio.sequencePlaying('cut')).toBe(false)
  })

  it('plays each clip in order with a short gap, then resolves true', async () => {
    const done = audio.playSequence(['a.mp3', 'b.mp3', 'c.mp3'], 'abc')
    await flush()
    const start = el().plays.length
    expect(el().plays.slice(start - 1)).toEqual(['a.mp3'])
    expect(audio.sequencePlaying('abc')).toBe(true)

    el().end()
    await vi.advanceTimersByTimeAsync(audio.SEQUENCE_GAP_MS - 1)
    expect(el().plays.slice(start)).toEqual([]) // still the gap
    expect(audio.sequencePlaying('abc')).toBe(true)
    await vi.advanceTimersByTimeAsync(1)
    expect(el().plays.slice(start)).toEqual(['b.mp3'])

    el().end()
    await vi.advanceTimersByTimeAsync(audio.SEQUENCE_GAP_MS)
    el().end()
    expect(el().plays.slice(start)).toEqual(['b.mp3', 'c.mp3'])
    await expect(done).resolves.toBe(true)
    expect(audio.sequencePlaying('abc')).toBe(false)
  })

  it('stops when another sound starts, and never resumes', async () => {
    const done = audio.playSequence(['a.mp3', 'b.mp3'], 'ab')
    await flush()
    await audio.playAudio('x.mp3')
    await expect(done).resolves.toBe(false)
    expect(audio.sequencePlaying('ab')).toBe(false)
    const n = el().plays.length
    el().end() // x ends: nothing follows
    await vi.advanceTimersByTimeAsync(5_000)
    expect(el().plays.length).toBe(n)
  })

  it('stops in the gap between lines (the card changed)', async () => {
    const done = audio.playSequence(['a.mp3', 'b.mp3'], 'ab')
    await flush()
    const n = el().plays.length
    el().end()
    audio.stopSequence()
    await vi.advanceTimersByTimeAsync(5_000)
    expect(el().plays.length).toBe(n)
    await expect(done).resolves.toBe(false)
  })

  it('stopSequence leaves a single clip alone; stopAudio stops everything', async () => {
    await audio.playAudio('x.mp3')
    audio.stopSequence()
    expect(el().paused).toBe(false)
    audio.stopAudio()
    expect(el().paused).toBe(true)
  })

  it('a new sequence replaces the one playing', async () => {
    const first = audio.playSequence(['a.mp3', 'b.mp3'], 'ab')
    await flush()
    const second = audio.playSequence(['c.mp3', 'd.mp3'], 'cd')
    await expect(first).resolves.toBe(false)
    await flush()
    expect(audio.sequencePlaying('cd')).toBe(true)
    expect(el().plays.at(-1)).toBe('c.mp3')
    el().end()
    await vi.advanceTimersByTimeAsync(audio.SEQUENCE_GAP_MS)
    expect(el().plays.at(-1)).toBe('d.mp3')
    el().end()
    await expect(second).resolves.toBe(true)
  })

  it('gives up quietly when the browser blocks playback (autoplay)', async () => {
    FakeAudio.blocked = true
    await expect(audio.playSequence(['a.mp3', 'b.mp3'], 'ab')).resolves.toBe(false)
    expect(audio.sequencePlaying('ab')).toBe(false)
  })

  it('stops at a line that fails to load', async () => {
    const done = audio.playSequence(['a.mp3', 'b.mp3'], 'ab')
    await flush()
    el().dispatchEvent(new Event('error'))
    await expect(done).resolves.toBe(false)
  })
})

describe('a clip that won’t load', () => {
  it('is known at once when it fails, and a good retry clears it', async () => {
    FakeAudio.network = 'broken'
    await audio.playAudio('x.mp3')
    expect(audio.wontLoad(['x.mp3', 'x-slow.mp3'])).toBe(true)
    expect(audio.wontLoad(['y.mp3'])).toBe(false)
    FakeAudio.network = 'ok'
    await audio.playAudio('x.mp3')
    expect(audio.wontLoad(['x.mp3'])).toBe(false)
  })

  it('counts as not loading after a while, and playing late after all takes that back', async () => {
    FakeAudio.network = 'slow'
    void audio.playAudio('x.mp3')
    await vi.advanceTimersByTimeAsync(audio.LOAD_WAIT_MS - 1)
    expect(audio.wontLoad(['x.mp3'])).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(audio.wontLoad(['x.mp3'])).toBe(true)
    el().dispatchEvent(new Event('playing'))
    expect(audio.wontLoad(['x.mp3'])).toBe(false)
  })

  it('says nothing about a clip that was stopped or replaced while loading', async () => {
    FakeAudio.network = 'slow'
    void audio.playAudio('x.mp3')
    audio.stopAudio()
    await vi.advanceTimersByTimeAsync(5_000)
    expect(audio.wontLoad(['x.mp3'])).toBe(false)
    void audio.playAudio('x.mp3')
    FakeAudio.network = 'ok'
    await audio.playAudio('y.mp3')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(audio.wontLoad(['x.mp3', 'y.mp3'])).toBe(false)
  })

  it('is not a clip he plays again before it ends (Safari fires no second playing event)', async () => {
    FakeAudio.safari = true
    await audio.playAudio('x.mp3')
    await audio.playAudio('x.mp3')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(audio.wontLoad(['x.mp3'])).toBe(false)
    // The same for a line of a conversation.
    void audio.playSequence(['x.mp3', 'y.mp3'], 'xy')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(audio.wontLoad(['x.mp3'])).toBe(false)
  })

  it('is not what blocked autoplay is', async () => {
    FakeAudio.blocked = true
    await audio.playAudio('x.mp3')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(audio.wontLoad(['x.mp3'])).toBe(false)
  })

  it('ends a conversation, which knows why by the time it resolves', async () => {
    FakeAudio.network = 'broken'
    const known = audio.playSequence(['a.mp3', 'b.mp3'], 'ab').then((ok) => [ok, audio.wontLoad(['a.mp3', 'b.mp3'])])
    await expect(known).resolves.toEqual([false, true])
  })
})

describe('a download of sounds', () => {
  /** A phone with room for so many clips (Infinity: all), on a line that loses the clips `lost` says. */
  async function phone({ room = Infinity, lost = () => false, missing = () => false }: { room?: number; lost?: (n: number) => boolean; missing?: (n: number) => boolean } = {}) {
    const kept = new Set<string>()
    let asked = 0
    const fetched = vi.fn(async (_url: string, init?: RequestInit) => {
      const n = asked++
      await new Promise((r) => setTimeout(r, 10))
      if (init?.signal?.aborted) throw new DOMException('stopped', 'AbortError')
      if (lost(n)) throw new TypeError('no connection')
      return missing(n) ? new Response('', { status: 404 }) : new Response('mp3')
    })
    vi.stubGlobal('fetch', fetched)
    vi.stubGlobal('caches', {
      has: async () => kept.size > 0,
      open: async () => ({
        keys: async () => [...kept].map((u) => ({ url: `http://x${u}` })),
        match: async (u: string) => (kept.has(u) ? new Response('mp3') : undefined),
        delete: async (u: string) => kept.delete(u),
        put: async (u: string) => {
          if (kept.size >= room) throw new DOMException('full', 'QuotaExceededError')
          kept.add(u)
        },
      }),
    })
    return { files: Array.from({ length: 200 }, (_, i) => `n${i}.mp3`), kept, fetched }
  }
  const state = () => audio.audioDownload.get()
  afterEach(() => {
    vi.stubGlobal('caches', undefined)
  })

  it('counts a clip once it is saved, and gets only what is missing', async () => {
    const p = await phone()
    p.kept.add('/content/audio/n0.mp3')
    const done = audio.downloadAudio(p.files, 'all')
    void audio.downloadAudio(p.files, 'all') // a second tap doesn't start a second one
    await vi.advanceTimersByTimeAsync(0)
    expect(state().running).toEqual({ saved: 1, total: 200 })
    await vi.advanceTimersByTimeAsync(10)
    expect(state().running).toEqual({ saved: 7, total: 200 })
    await vi.advanceTimersByTimeAsync(2_000)
    await done
    expect(state()).toEqual({ set: 'all', running: null, problem: null })
    expect(p.kept.size).toBe(200)
    expect(p.fetched).toHaveBeenCalledTimes(199)
  })

  it('a new deck: the recordings of people it no longer has leave the phone, computer voices stay', async () => {
    const p = await phone()
    const { deck } = await import('./fixtures/deck')
    await audio.dropOldRecordings(deck) // nothing saved yet
    const on = { ...deck, notes: [{ ...deck.notes[0], audio: 'rec-aaaaaaaaaaaa.mp3' }] }
    const urls = ['rec-aaaaaaaaaaaa.mp3', 'rec-bbbbbbbbbbbb.mp3', 'kd-old.mp3'].map((f) => `/content/audio/${f}`)
    urls.forEach((u) => p.kept.add(u))
    await audio.dropOldRecordings(on)
    expect([...p.kept]).toEqual([urls[0], urls[2]])
  })

  it('a full phone: stops at once, says so, and leaves some room for his answers', async () => {
    const p = await phone({ room: 100 })
    void audio.downloadAudio(p.files, 'all')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(state()).toEqual({ set: 'all', running: null, problem: 'full' })
    expect(p.fetched.mock.calls.length).toBeLessThanOrEqual(106)
    expect(p.kept.size).toBe(40)
    // Nor do the quiet ones take that room again, until he asks for the download once more.
    expect(audio.roomForSounds()).toBe(false)
    const asked = p.fetched.mock.calls.length
    audio.prefetch(['n199.mp3'])
    await vi.advanceTimersByTimeAsync(100)
    expect(p.fetched).toHaveBeenCalledTimes(asked)
    void audio.downloadAudio(p.files, 'all')
    expect(audio.roomForSounds()).toBe(true)
    await vi.advanceTimersByTimeAsync(5_000)
  })

  it('the connection is gone: stops after 20 failures in a row', async () => {
    const p = await phone({ lost: (n) => n >= 50 })
    void audio.downloadAudio(p.files, 'all')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(state()).toEqual({ set: 'all', running: null, problem: 'stopped' })
    expect(p.kept.size).toBe(50)
    expect(p.fetched.mock.calls.length).toBeLessThan(80)
  })

  it('a clip lost here and there: the rest comes, and it says how many didn’t', async () => {
    const p = await phone({ lost: (n) => n % 10 === 0 })
    void audio.downloadAudio(p.files, 'all')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(state()).toEqual({ set: 'all', running: null, problem: 20 })
  })

  it('clips the server doesn’t have are no reason to stop', async () => {
    const p = await phone({ missing: (n) => n >= 50 && n < 100 })
    void audio.downloadAudio(p.files, 'all')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(state()).toEqual({ set: 'all', running: null, problem: 50 })
    expect(p.kept.size).toBe(150)
  })

  it('Stop: what is saved stays, no word about a problem, and the next one goes on from there', async () => {
    const p = await phone()
    void audio.downloadAudio(p.files, 'all')
    await vi.advanceTimersByTimeAsync(55)
    audio.stopAudioDownload()
    await vi.advanceTimersByTimeAsync(5_000)
    expect(state()).toEqual({ set: 'all', running: null, problem: null })
    expect(p.kept.size).toBe(30)
    void audio.downloadAudio(p.files, 'all')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(p.kept.size).toBe(200)
  })

  it('a small set first: the big one goes on from there, and each knows how much of it is here', async () => {
    const p = await phone()
    const small = p.files.slice(0, 20)
    void audio.downloadAudio(small, 'soon')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(state()).toEqual({ set: 'soon', running: null, problem: null })
    await expect(audio.savedClips()).resolves.toEqual(new Set(small))
    void audio.downloadAudio(p.files, 'all')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(p.fetched).toHaveBeenCalledTimes(200)
  })
})

describe('clipsIn', () => {
  it('counts Mix it up’s sentences and tips: whatever the deck says ends in .mp3', async () => {
    const { deck } = await import('./fixtures/deck')
    const pattern = { id: 'pt', tip: [{ t: 'Like ' }, { km: 'ទៅ', r: 'teu', audio: 'tip.mp3' }], items: [{ km: 'ទៅ', audio: 'mix.mp3' }] }
    const small = { ...deck, notes: [], lexicon: {}, drill: undefined, sounds: undefined, patterns: [pattern] } as unknown as typeof deck
    expect(audio.clipsIn(small)).toHaveLength(2)
  })

  it('counts the playable bits inside notes in either language (English Daily notes play English)', async () => {
    const { deck } = await import('./fixtures/deck')
    const base = { ...deck.notes[0], note: undefined, reply: undefined, words: [] }
    const one = { ...base, id: 'x', audio: 'x.mp3', audioSlow: 'x-slow.mp3', sayAudio: undefined, sayAudioSlow: undefined }
    const note = [{ t: 'Say ' }, { en: 'Got it', audio: 'en-got-it.mp3' }, { t: ' or ' }, { km: 'បាន', r: 'baan', audio: 'km-baan.mp3' }]
    const small = { ...deck, notes: [{ ...one, note }], lexicon: {}, drill: undefined, sounds: undefined }
    expect(audio.clipsIn(small)).toHaveLength(4)
  })

  it('counts the build-up pieces of a long phrase', async () => {
    const { deck } = await import('./fixtures/deck')
    const note = { ...deck.notes[1], audio: 'x.mp3', audioSlow: 'x.mp3', sayAudio: undefined, sayAudioSlow: undefined, chunks: [{ km: 'ទេ', r: 'te?', audio: 'piece.mp3' }] }
    expect(audio.clipsIn({ ...deck, notes: [note], lexicon: {}, sounds: undefined })).toHaveLength(2)
  })

  it('counts both voices of every word and of every sound pair (Sounds)', async () => {
    const { deck } = await import('./fixtures/deck')
    const word = { km: 'តា', r: 'taa', g: 'grandpa', audio: 'w-taa.mp3', audioM: 'w-taa-m.mp3' }
    const other = { km: 'ថា', r: 'thaa', g: 'that', audio: 'w-thaa.mp3', audioM: 'w-thaa-m.mp3' }
    const guide = { ...deck.sounds![0], hard: [{ km: 'ក', r: 'k', audio: 'w-k.mp3' }], steps: [], trick: [], check: [], pairs: [{ id: 'snd-x-1', a: word, b: other }] }
    const small = { ...deck, notes: [], lexicon: { តា: word }, drill: undefined, sounds: [guide] }
    // w-taa, w-taa-m (lexicon and pair, once each), w-thaa, w-thaa-m, w-k.
    expect(audio.clipsIn(small)).toHaveLength(5)
  })
})
