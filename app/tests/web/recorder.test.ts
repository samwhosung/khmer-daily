import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_TAKE_MS, Recorder, pickMime, recorderError } from '@web/lib/recorder'

/** A mic track: remembers whether it was stopped (the browser's mic indicator goes off). */
class FakeTrack {
  stopped = false
  stop() {
    this.stopped = true
  }
}
class FakeStream {
  tracks = [new FakeTrack()]
  getTracks() {
    return this.tracks
  }
}

/** Just enough of MediaRecorder: stop() flushes one chunk, then fires stop. */
class FakeMediaRecorder {
  static supported = new Set(['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'])
  static last: FakeMediaRecorder
  static isTypeSupported(m: string) {
    return FakeMediaRecorder.supported.has(m)
  }
  state: 'inactive' | 'recording' = 'inactive'
  mimeType: string
  ondataavailable: ((e: { data: Blob }) => void) | null = null
  onstop: (() => void) | null = null
  onerror: (() => void) | null = null
  /** Bytes the next take holds (0 = an empty take). */
  bytes = 3
  constructor(
    public stream: FakeStream,
    opts?: { mimeType?: string },
  ) {
    this.mimeType = opts?.mimeType ?? ''
    FakeMediaRecorder.last = this
  }
  start() {
    this.state = 'recording'
  }
  stop() {
    if (this.state === 'inactive') throw new DOMException('inactive', 'InvalidStateError')
    this.state = 'inactive'
    this.ondataavailable?.({ data: new Blob([new Uint8Array(this.bytes)], { type: this.mimeType }) })
    this.onstop?.()
  }
}

let getUserMedia: ReturnType<typeof vi.fn>
let streams: FakeStream[]
let created: string[]
let revoked: string[]
const flush = () => vi.advanceTimersByTimeAsync(0)

beforeEach(() => {
  vi.useFakeTimers()
  streams = []
  created = []
  revoked = []
  FakeMediaRecorder.supported = new Set(['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'])
  getUserMedia = vi.fn(async () => {
    const s = new FakeStream()
    streams.push(s)
    return s
  })
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
  vi.stubGlobal('MediaRecorder', FakeMediaRecorder)
  let n = 0
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
    const u = `blob:take-${++n}`
    created.push(u)
    return u
  })
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation((u: string) => void revoked.push(u))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('pickMime', () => {
  it('prefers webm/opus, then mp4 (Safari), then the browser default', () => {
    expect(pickMime()).toBe('audio/webm;codecs=opus')
    FakeMediaRecorder.supported = new Set(['audio/mp4'])
    expect(pickMime()).toBe('audio/mp4')
    FakeMediaRecorder.supported = new Set()
    expect(pickMime()).toBeUndefined()
  })
})

describe('recorderError', () => {
  it('tells denied, missing and busy microphones apart', () => {
    expect(recorderError(new DOMException('x', 'NotAllowedError'))).toBe('denied')
    expect(recorderError(new DOMException('x', 'SecurityError'))).toBe('denied')
    expect(recorderError(new DOMException('x', 'NotFoundError'))).toBe('no-mic')
    expect(recorderError(new DOMException('x', 'NotReadableError'))).toBe('busy')
    expect(recorderError(new Error('?'))).toBe('failed')
  })
})

describe('Recorder', () => {
  it('asks, records, and gives a blob URL; the mic is released after the take', async () => {
    const r = new Recorder()
    const states: string[] = []
    r.subscribe(() => states.push(r.snapshot.state))
    const p = r.start()
    expect(r.snapshot.state).toBe('asking')
    await p
    expect(r.snapshot.state).toBe('recording')
    expect(r.snapshot.startedAt).toBeTypeOf('number')
    expect(getUserMedia).toHaveBeenCalledWith({ audio: true })
    expect(FakeMediaRecorder.last.mimeType).toBe('audio/webm;codecs=opus')
    expect(streams[0].tracks[0].stopped).toBe(false)

    r.stop()
    expect(r.snapshot).toMatchObject({ state: 'ready', url: 'blob:take-1', error: null, startedAt: null })
    expect(streams[0].tracks[0].stopped).toBe(true)
    expect(states).toEqual(['asking', 'recording', 'ready'])
  })

  it('stops by itself after 8 seconds', async () => {
    const r = new Recorder()
    await r.start()
    await vi.advanceTimersByTimeAsync(MAX_TAKE_MS - 1)
    expect(r.snapshot.state).toBe('recording')
    await vi.advanceTimersByTimeAsync(1)
    expect(r.snapshot.state).toBe('ready')
    expect(streams[0].tracks[0].stopped).toBe(true)
  })

  it('revokes the previous take when recording again, and on reset/dispose', async () => {
    const r = new Recorder()
    await r.start()
    r.stop()
    await r.start()
    expect(revoked).toEqual(['blob:take-1'])
    r.stop()
    expect(r.snapshot.url).toBe('blob:take-2')
    r.reset()
    expect(revoked).toEqual(['blob:take-1', 'blob:take-2'])
    expect(r.snapshot.state).toBe('idle')

    await r.start()
    r.stop()
    r.dispose()
    expect(revoked).toContain('blob:take-3')
  })

  it('never stores a take anywhere but memory (no IndexedDB, no fetch)', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    vi.stubGlobal('indexedDB', new Proxy({}, { get: () => fetchSpy }))
    const r = new Recorder()
    await r.start()
    r.stop()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('reports a denied microphone', async () => {
    getUserMedia.mockRejectedValueOnce(new DOMException('no', 'NotAllowedError'))
    const r = new Recorder()
    await r.start()
    expect(r.snapshot).toMatchObject({ state: 'error', error: 'denied' })
  })

  it('reports no microphone', async () => {
    getUserMedia.mockRejectedValueOnce(new DOMException('none', 'NotFoundError'))
    const r = new Recorder()
    await r.start()
    expect(r.snapshot).toMatchObject({ state: 'error', error: 'no-mic' })
  })

  it('reports an unsupported browser without asking for the mic', async () => {
    vi.stubGlobal('MediaRecorder', undefined)
    const r = new Recorder()
    await r.start()
    expect(r.snapshot).toMatchObject({ state: 'error', error: 'unsupported' })
    expect(getUserMedia).not.toHaveBeenCalled()

    vi.stubGlobal('MediaRecorder', FakeMediaRecorder)
    vi.stubGlobal('navigator', {})
    await r.start()
    expect(r.snapshot.error).toBe('unsupported')
  })

  it('an empty take is an error, not a silent clip', async () => {
    const r = new Recorder()
    await r.start()
    FakeMediaRecorder.last.bytes = 0
    r.stop()
    expect(r.snapshot).toMatchObject({ state: 'error', error: 'failed' })
    expect(created).toEqual([])
  })

  it('cancelling while the permission prompt is up drops the stream when it arrives', async () => {
    let grant!: (s: FakeStream) => void
    getUserMedia.mockImplementationOnce(() => new Promise((res) => (grant = res)))
    const r = new Recorder()
    const p = r.start()
    expect(r.snapshot.state).toBe('asking')
    r.stop()
    expect(r.snapshot.state).toBe('idle')
    const s = new FakeStream()
    grant(s)
    await p
    await flush()
    expect(r.snapshot.state).toBe('idle')
    expect(s.tracks[0].stopped).toBe(true)
  })

  it('dispose while recording releases the mic and makes no URL', async () => {
    const r = new Recorder()
    await r.start()
    r.dispose()
    expect(streams[0].tracks[0].stopped).toBe(true)
    expect(created).toEqual([])
    await vi.advanceTimersByTimeAsync(MAX_TAKE_MS)
    expect(created).toEqual([])
  })
})
