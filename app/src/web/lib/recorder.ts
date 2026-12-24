import { useEffect, useRef, useSyncExternalStore } from 'react'

/**
 * Record one short take from the microphone, for "Say it" (hear the model, then yourself).
 *
 * Takes stay in memory as a blob URL: never IndexedDB, never synced, never uploaded.
 * Each new take (or dispose) revokes the previous URL, and the microphone is released
 * (tracks stopped) as soon as a take ends, so the browser's mic indicator goes away.
 */

export type RecorderState = 'idle' | 'asking' | 'recording' | 'ready' | 'error'
/** What went wrong; the words for each are in lib/i18n/enapp.ts (sayIt.errors). */
export type RecorderError = 'unsupported' | 'denied' | 'no-mic' | 'busy' | 'failed'

export interface RecorderSnapshot {
  state: RecorderState
  /** Blob URL of the last take (state 'ready'). */
  url: string | null
  error: RecorderError | null
  /** Date.now() when recording started (state 'recording'), for a seconds counter. */
  startedAt: number | null
}

/** A take stops by itself after this long. */
export const MAX_TAKE_MS = 8000

/** Formats to try, best first; none supported means the browser's default. */
const MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']

export function recorderSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined'
}

/** The first recording format this browser supports, or undefined for its default. */
export function pickMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return undefined
  return MIME_CANDIDATES.find((m) => {
    try {
      return MediaRecorder.isTypeSupported(m)
    } catch {
      return false
    }
  })
}

/** Map a getUserMedia / MediaRecorder failure to what we tell the learner. */
export function recorderError(e: unknown): RecorderError {
  const name = (e as { name?: string } | null)?.name
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') return 'no-mic'
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') return 'busy'
  return 'failed'
}

const IDLE: RecorderSnapshot = { state: 'idle', url: null, error: null, startedAt: null }

export class Recorder {
  private snap: RecorderSnapshot = IDLE
  private listeners = new Set<() => void>()
  private stream: MediaStream | null = null
  private rec: MediaRecorder | null = null
  private chunks: Blob[] = []
  private timer: ReturnType<typeof setTimeout> | undefined
  /** Bumped by every start/cancel, so a late getUserMedia answer for an abandoned take is dropped. */
  private attempt = 0
  private disposed = false

  get snapshot(): RecorderSnapshot {
    return this.snap
  }

  subscribe = (cb: () => void) => {
    this.listeners.add(cb)
    return () => void this.listeners.delete(cb)
  }

  private set(next: Partial<RecorderSnapshot>) {
    this.snap = { ...this.snap, ...next }
    this.listeners.forEach((l) => l())
  }

  private revoke() {
    if (this.snap.url) URL.revokeObjectURL(this.snap.url)
  }

  private release() {
    clearTimeout(this.timer)
    this.timer = undefined
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
  }

  /** Ask for the mic (first time) and start a take. Drops the previous take. */
  async start(): Promise<void> {
    if (this.disposed || this.snap.state === 'asking' || this.snap.state === 'recording') return
    this.revoke()
    if (!recorderSupported()) return this.set({ state: 'error', error: 'unsupported', url: null, startedAt: null })
    const attempt = ++this.attempt
    this.set({ state: 'asking', error: null, url: null, startedAt: null })
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (e) {
      if (attempt === this.attempt && !this.disposed) this.set({ state: 'error', error: recorderError(e) })
      return
    }
    if (attempt !== this.attempt || this.disposed) {
      stream.getTracks().forEach((t) => t.stop()) // cancelled while the prompt was up
      return
    }
    this.stream = stream
    try {
      const mimeType = pickMime()
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      this.rec = rec
      this.chunks = []
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) this.chunks.push(e.data)
      }
      rec.onstop = () => {
        if (this.rec !== rec) return
        this.rec = null
        this.release()
        if (this.disposed || attempt !== this.attempt) return
        const blob = new Blob(this.chunks, { type: rec.mimeType || mimeType || this.chunks[0]?.type || 'audio/webm' })
        this.chunks = []
        if (!blob.size) return this.set({ state: 'error', error: 'failed', startedAt: null })
        this.set({ state: 'ready', url: URL.createObjectURL(blob), startedAt: null })
      }
      rec.onerror = () => {
        if (this.rec !== rec) return
        this.rec = null
        this.release()
        if (!this.disposed) this.set({ state: 'error', error: 'failed', startedAt: null })
      }
      rec.start()
      this.timer = setTimeout(() => this.stop(), MAX_TAKE_MS)
      this.set({ state: 'recording', startedAt: Date.now() })
    } catch (e) {
      this.rec = null
      this.release()
      this.set({ state: 'error', error: recorderError(e) })
    }
  }

  /** End the take; the snapshot turns 'ready' with its URL once the recorder flushes. Cancels a pending mic prompt. */
  stop(): void {
    clearTimeout(this.timer)
    this.timer = undefined
    if (this.snap.state === 'asking') {
      this.attempt++
      this.set({ state: 'idle' })
      return
    }
    const rec = this.rec
    if (!rec) return
    if (rec.state !== 'inactive') {
      try {
        rec.stop()
        return
      } catch {
        // fall through: treat as failed
      }
    }
    this.rec = null
    this.release()
    this.set({ state: 'error', error: 'failed', startedAt: null })
  }

  /** Forget the take (revoke its URL) and go back to idle. */
  reset(): void {
    if (this.snap.state === 'asking' || this.snap.state === 'recording') {
      this.attempt++
      const rec = this.rec
      this.rec = null
      try {
        if (rec && rec.state !== 'inactive') rec.stop()
      } catch {
        // ignore
      }
      this.release()
    }
    this.revoke()
    this.set(IDLE)
  }

  /** Stop everything for good: release the mic and revoke the take. */
  dispose(): void {
    this.reset()
    this.disposed = true
    this.listeners.clear()
  }
}

/**
 * Hook: one Recorder per component. Unmounting releases the mic and revokes the take
 * (reset, not dispose, so React StrictMode's mount-unmount-mount keeps a working instance).
 */
export function useRecorder() {
  const ref = useRef<Recorder | null>(null)
  if (!ref.current) ref.current = new Recorder()
  const rec = ref.current
  const snap = useSyncExternalStore(rec.subscribe, () => rec.snapshot)
  useEffect(() => () => rec.reset(), [rec])
  return {
    ...snap,
    supported: recorderSupported(),
    start: () => void rec.start(),
    stop: () => rec.stop(),
    reset: () => rec.reset(),
  }
}
