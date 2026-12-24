// Record mode: the microphone, for a whole recording session. Unlike lib/recorder.ts (Say it:
// one take, mic released right after), this keeps one AudioContext and one mic stream while
// the speaker works through the list, meters the level, and stops a take by itself once the
// speaker has finished (vad.ts). The mic is only ever asked for from a tap, and released
// when the page goes to the background, the screen closes, or (iPhone) after each take, so
// the take plays back on the loudspeaker at full volume.
import { recorderError, recorderSupported, type RecorderError } from '../../lib/recorder'
import { assessTake, frameLevel, meterLevel, vadInit, vadStep, VAD_DEFAULTS, type TakeWarning, type VadState } from './vad'

export type EngineState = 'idle' | 'asking' | 'recording' | 'error'

export interface EngineSnapshot {
  state: EngineState
  error: RecorderError | null
  /** performance.now() when the take really started (the recorder's start event). */
  startedAt: number | null
}

export interface Take {
  blob: Blob
  url: string
  /** As recorded (may carry codecs). */
  mime: string
  ms: number
  speechMs: number
  warnings: TakeWarning[]
}

const FRAME_MS = 50

/** Formats to try, best first. A format only counts if this browser can also play it back. */
const MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus']

export function pickRecordMime(
  supported: (m: string) => boolean = (m) => typeof MediaRecorder !== 'undefined' && !!MediaRecorder.isTypeSupported?.(m),
  canPlay: (m: string) => boolean = (m) => typeof Audio !== 'undefined' && new Audio().canPlayType(m) !== '',
): string | undefined {
  return MIME_CANDIDATES.find((m) => {
    try {
      return supported(m) && canPlay(m)
    } catch {
      return false
    }
  })
}

/** iPhone/iPad (iPadOS reports itself as a Mac with touch). */
export const isIOS = () =>
  typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

const IDLE: EngineSnapshot = { state: 'idle', error: null, startedAt: null }

export class RecordEngine {
  private snap: EngineSnapshot = IDLE
  private listeners = new Set<() => void>()
  private levelListeners = new Set<(level: number, rms: number) => void>()
  private ctx: AudioContext | null = null
  private stream: MediaStream | null = null
  private source: MediaStreamAudioSourceNode | null = null
  private analyser: AnalyserNode | null = null
  private buf: Float32Array<ArrayBuffer> | null = null
  private rec: MediaRecorder | null = null
  private meter: ReturnType<typeof setInterval> | undefined
  private vad: VadState = vadInit()
  private discard = false
  /** A take is under way (from the tap until it resolves): a double tap can't start a second recorder. */
  private busy = false
  private attempt = 0
  private disposed = false
  /** iPhone: release the mic after every take (playback is quiet while it's held). */
  releaseAfterTake = isIOS()

  get snapshot() {
    return this.snap
  }
  subscribe = (cb: () => void) => (this.listeners.add(cb), () => void this.listeners.delete(cb))
  /** Level 0..1 about 20 times a second while recording (and 0 when it ends). Not React state: draw it directly. */
  onLevel = (cb: (level: number, rms: number) => void) => (this.levelListeners.add(cb), () => void this.levelListeners.delete(cb))

  private set(next: Partial<EngineSnapshot>) {
    this.snap = { ...this.snap, ...next }
    this.listeners.forEach((l) => l())
  }

  get hasStream() {
    return !!this.stream?.getTracks().some((t) => t.readyState === 'live')
  }

  /** Call from the tap that starts a take: creates/resumes the one AudioContext while the gesture counts. */
  private wakeContext() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (AC) this.ctx = new AC()
      }
      if (this.ctx?.state === 'suspended') void this.ctx.resume().catch(() => {})
    } catch {
      this.ctx = null // no metering; recording still works with a manual stop
    }
  }

  private async ensureStream(attempt: number): Promise<MediaStream | null> {
    if (this.hasStream) return this.stream
    this.set({ state: 'asking', error: null })
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        // No echo cancellation: nothing plays while recording, and on Android it switches the
        // phone to call mode (quieter playback, phone-call sound). Noise suppression helps with a fan.
        audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      })
    } catch (e) {
      if (attempt === this.attempt && !this.disposed) this.set({ state: 'error', error: recorderError(e) })
      return null
    }
    if (attempt !== this.attempt || this.disposed) {
      stream.getTracks().forEach((t) => t.stop())
      return null
    }
    this.stream = stream
    // A track ending on its own (another app took the mic, Bluetooth gone): forget the stream.
    stream.getTracks().forEach((t) => t.addEventListener('ended', () => this.stream === stream && this.release()))
    try {
      this.source?.disconnect()
      if (this.ctx) {
        this.source = this.ctx.createMediaStreamSource(stream)
        this.analyser = this.ctx.createAnalyser()
        this.analyser.fftSize = 2048
        this.buf = new Float32Array(this.analyser.fftSize)
        this.source.connect(this.analyser)
      }
    } catch {
      this.source = this.analyser = null
    }
    return stream
  }

  /**
   * Start a take; resolves with it when it ends (by itself after the speaker stops, at the time
   * limit, or by stop()). Null when it was cancelled or failed (see the snapshot's error).
   */
  async start(opts: { chars?: number } = {}): Promise<Take | null> {
    if (this.disposed || this.busy || this.snap.state === 'asking' || this.snap.state === 'recording') return null
    if (!recorderSupported()) {
      this.set({ state: 'error', error: 'unsupported' })
      return null
    }
    this.busy = true
    try {
      return await this.take(opts.chars)
    } finally {
      this.busy = false
    }
  }

  private async take(chars: number | undefined): Promise<Take | null> {
    const attempt = ++this.attempt
    this.wakeContext()
    const stream = await this.ensureStream(attempt)
    if (!stream || attempt !== this.attempt) return null
    // The context may still be waking up (first take; iPhone after the mic was let go): give it
    // a moment, so the take is metered from the start. Each frame checks again anyway.
    const ctx = this.ctx
    if (ctx && ctx.state !== 'running') {
      await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 300))])
      if (attempt !== this.attempt || this.disposed) return null
    }

    const mimeType = pickRecordMime()
    let rec: MediaRecorder
    try {
      rec = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 128_000 } : undefined)
    } catch (e) {
      this.release()
      this.set({ state: 'error', error: recorderError(e) })
      return null
    }
    this.rec = rec
    this.discard = false
    this.vad = vadInit()
    /** Whether any frame of this take was metered (Web Audio running). */
    const meter = { any: false }
    const chunks: Blob[] = []

    return new Promise<Take | null>((resolve) => {
      let startedAt = performance.now()
      rec.ondataavailable = (e) => e.data?.size && chunks.push(e.data)
      rec.onstart = () => {
        startedAt = performance.now()
        this.set({ state: 'recording', startedAt, error: null })
        this.startMeter(meter)
      }
      rec.onerror = () => {
        this.endTake()
        if (this.rec === rec) this.rec = null
        this.release()
        if (!this.disposed) this.set({ state: 'error', error: 'failed', startedAt: null })
        resolve(null)
      }
      rec.onstop = () => {
        const ms = Math.round(performance.now() - startedAt)
        this.endTake()
        if (this.rec === rec) this.rec = null
        if (this.releaseAfterTake) this.release()
        if (this.disposed || this.discard) {
          if (!this.disposed) this.set({ state: 'idle', startedAt: null })
          return resolve(null)
        }
        const type = rec.mimeType || mimeType || chunks[0]?.type || 'audio/webm'
        const blob = new Blob(chunks, { type })
        if (!blob.size) {
          this.set({ state: 'error', error: 'failed', startedAt: null })
          return resolve(null)
        }
        this.set({ state: 'idle', startedAt: null })
        const v = this.vad
        resolve({
          blob,
          url: URL.createObjectURL(blob),
          mime: type,
          ms,
          speechMs: meter.any ? v.speechMs : ms,
          warnings: meter.any ? assessTake(v, chars) : ms < 400 ? ['short'] : [],
        })
      }
      try {
        rec.start()
      } catch (e) {
        this.rec = null
        this.release()
        this.set({ state: 'error', error: recorderError(e) })
        resolve(null)
      }
    })
  }

  private startMeter(meter: { any: boolean }) {
    clearInterval(this.meter)
    let last = performance.now()
    this.meter = setInterval(() => {
      const now = performance.now()
      const dtMs = now - last
      last = now
      let rms = 0
      let peak = 0
      // Checked every frame: a context that wakes up mid-take starts metering then.
      const metering = !!this.analyser && !!this.buf && this.ctx?.state === 'running'
      if (metering && this.analyser && this.buf) {
        meter.any = true
        this.analyser.getFloatTimeDomainData(this.buf)
        ;({ rms, peak } = frameLevel(this.buf))
      }
      // Without metering (no Web Audio) only the time limit applies.
      this.vad = vadStep(this.vad, { rms, peak, dtMs }, metering ? VAD_DEFAULTS : { ...VAD_DEFAULTS, silenceMs: Infinity })
      const level = meterLevel(rms)
      this.levelListeners.forEach((l) => l(level, rms))
      if (this.vad.stop) this.stop()
    }, FRAME_MS)
  }

  private endTake() {
    clearInterval(this.meter)
    this.meter = undefined
    this.levelListeners.forEach((l) => l(0, 0))
  }

  /** End the take now (it resolves start()'s promise), or cancel a pending mic prompt. */
  stop() {
    const rec = this.rec
    if (this.snap.state === 'asking') {
      this.attempt++
      // A recorder already started but not yet reporting (iPhone): stop it too, and drop the take.
      if (rec && rec.state !== 'inactive') {
        this.discard = true
        try {
          rec.stop()
        } catch {
          this.rec = null
          this.endTake()
        }
      }
      this.set({ state: 'idle', startedAt: null })
      return
    }
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop()
      } catch {
        this.rec = null
        this.endTake()
        this.set({ state: 'idle', startedAt: null })
      }
    }
  }

  /** Throw the take away (the page went to the background mid-take). */
  cancel() {
    this.discard = true
    this.stop()
  }

  /** Let go of the microphone (the browser's mic indicator goes off). The next take asks again, silently once allowed. */
  release() {
    if (this.rec && this.rec.state !== 'inactive') this.cancel()
    try {
      this.source?.disconnect()
    } catch {
      // already gone
    }
    this.source = null
    this.analyser = null
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
  }

  clearError() {
    if (this.snap.state === 'error') this.set({ state: 'idle', error: null })
  }

  /** Let go of the mic and close the AudioContext (the screen is gone); the next take makes a new one. */
  closeContext() {
    this.release()
    const ctx = this.ctx
    this.ctx = null
    void ctx?.close().catch(() => {})
  }

  dispose() {
    this.release()
    this.disposed = true
    void this.ctx?.close().catch(() => {})
    this.ctx = null
    this.listeners.clear()
    this.levelListeners.clear()
  }
}

// ---------------------------------------------------------------- playback

/** A short silent WAV, played from the first tap so iPhone lets this element play later on its own. */
function silentWav(): string {
  const n = 64
  const b = new Uint8Array(44 + n * 2)
  const v = new DataView(b.buffer)
  const s = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  s(0, 'RIFF')
  v.setUint32(4, 36 + n * 2, true)
  s(8, 'WAVEfmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, 8000, true)
  v.setUint32(28, 16000, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  s(36, 'data')
  v.setUint32(40, n * 2, true)
  return `data:audio/wav;base64,${btoa(String.fromCharCode(...b))}`
}

/** One audio element for takes: play a URL, know whether it's playing. */
export class TakePlayer {
  private el: HTMLAudioElement | null = null
  private primed = false
  private listeners = new Set<() => void>()
  private _playing: string | null = null

  get playing() {
    return this._playing
  }
  subscribe = (cb: () => void) => (this.listeners.add(cb), () => void this.listeners.delete(cb))
  private emit() {
    this.listeners.forEach((l) => l())
  }

  private get audio() {
    if (!this.el) {
      const el = new Audio()
      el.preload = 'auto'
      const done = () => {
        this._playing = null
        this.emit()
      }
      el.addEventListener('ended', done)
      el.addEventListener('pause', done)
      el.addEventListener('error', done)
      this.el = el
    }
    return this.el
  }

  /** Call from a tap. */
  prime() {
    if (this.primed) return
    this.primed = true
    const el = this.audio
    el.src = silentWav()
    void el
      .play()
      .then(() => el.pause())
      .catch(() => {})
  }

  /** Play (restart) a URL; false if the browser refused. */
  async play(url: string): Promise<boolean> {
    const el = this.audio
    el.src = url
    el.currentTime = 0
    try {
      await el.play()
      this._playing = url
      this.emit()
      return true
    } catch {
      this._playing = null
      this.emit()
      return false
    }
  }

  stop() {
    this.el?.pause()
  }

  /** Drop the audio element (the screen is gone); listeners stay, the next play makes a new one. */
  release() {
    this.stop()
    if (this.el) {
      this.el.removeAttribute('src')
      this.el.load()
    }
    this.el = null
    this.primed = false
  }

  dispose() {
    this.release()
    this.listeners.clear()
  }
}
