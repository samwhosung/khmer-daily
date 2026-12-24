// Record mode: kept takes, skips and checked phrases go to the server in the background, one at a time, retried
// with backoff. Until the server has one it waits in IndexedDB ('kd-record', apart from the
// app's own 'khmer-daily' database), so closing the tab or losing the signal loses nothing:
// the next visit sends it. The pure parts are tested in tests/web/recordUploads.test.ts.
import { openDB, type IDBPDatabase } from 'idb'
import type { SkipReason } from '@shared/api'
import type { CheckInput } from '@shared/checks'
import { blobToBase64, RecApiError, sendCheck, skipClip, uploadClip, uploadMime } from '../../lib/recordApi'

export interface PendingUpload {
  /** `${token}|${key}`: a newer take or skip of the same text replaces the older one. */
  id: string
  token: string
  key: string
  km: string
  kind: 'clip' | 'skip' | 'check'
  /** Changes with every replacement, so a finished upload doesn't delete a newer take. */
  ver: string
  at: number
  tries: number
  /** Not before this time (backoff). */
  nextAt: number
  /**
   * The server refused it for good (too short, a limit). Kept anyway (audio is never thrown
   * away on a failure): not retried on its own, only on the next visit or a new take of the text.
   */
  held?: boolean
  // clip
  mime?: string
  ms?: number
  data?: ArrayBuffer
  consent?: string
  // skip
  reason?: SkipReason
  note?: string
  meaning?: string
  // check (key: checkKey)
  check?: CheckInput
}

export type Outcome = 'retry' | 'hold' | 'revoked'

/**
 * What to do after a failed attempt: status 0 = no network. Nothing is ever deleted on a
 * failure: 'hold' keeps the take on the phone (playable, retried next visit or replaced by a
 * new take), it just stops trying now. A 403 (origin) or 415 is a setup problem on our side,
 * not the take's: keep retrying.
 */
export function classifyFailure(status: number): Outcome {
  if (status === 404 || status === 410) return 'revoked'
  if (status === 0 || status === 403 || status === 408 || status === 415 || status === 425 || status === 429 || status >= 500) return 'retry'
  return 'hold' // the server won't take it as it is (too short, too big, over the limit)
}

/** Wait before attempt number `tries + 1`: 2 s, 4 s, 8 s … up to 2 minutes, ±20%. */
export function backoffMs(tries: number, rand: () => number = Math.random): number {
  const base = Math.min(120_000, 2000 * 2 ** Math.max(0, tries - 1))
  return Math.round(base * (0.8 + 0.4 * rand()))
}

/** The next item to send (oldest due first), or how long until one is due. */
export function pickNext(items: readonly PendingUpload[], now: number): { item: PendingUpload } | { waitMs: number } | null {
  const live = items.filter((i) => !i.held)
  if (!live.length) return null
  const due = live.filter((i) => i.nextAt <= now).sort((a, b) => a.at - b.at)
  if (due.length) return { item: due[0] }
  return { waitMs: Math.min(...live.map((i) => i.nextAt)) - now }
}

export interface UploadSnapshot {
  /** Still to send (held ones not counted). */
  pending: number
  /** Refused by the server, kept on the phone. */
  held: number
  /** An attempt is in flight. */
  busy: boolean
  /** The last attempt couldn't reach the server. */
  offline: boolean
  /** The server says this link is gone. */
  revoked: boolean
}

export type Settled = { key: string; kind: PendingUpload['kind']; ok: true; updatedAt?: number } | { key: string; kind: PendingUpload['kind']; ok: false; message: string }

const DB = 'kd-record'
const STORE = 'pending'

let dbp: Promise<IDBPDatabase> | null = null
function db() {
  return (dbp ??= openDB(DB, 1, {
    upgrade(d) {
      if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'id' })
    },
  }))
}

const newVer = () => Math.random().toString(36).slice(2) + Date.now().toString(36)

export class UploadQueue {
  private items = new Map<string, PendingUpload>()
  private snap: UploadSnapshot = { pending: 0, held: 0, busy: false, offline: false, revoked: false }
  private listeners = new Set<() => void>()
  private settledListeners = new Set<(s: Settled) => void>()
  private running = false
  private timer: ReturnType<typeof setTimeout> | undefined
  private persist = true
  private disposed = false
  private readonly onOnline = () => this.retryNow()
  private readonly onVisible = () => document.visibilityState === 'visible' && this.retryNow()

  constructor(private token: string) {}

  get snapshot() {
    return this.snap
  }
  subscribe = (cb: () => void) => (this.listeners.add(cb), () => void this.listeners.delete(cb))
  onSettled = (cb: (s: Settled) => void) => (this.settledListeners.add(cb), () => void this.settledListeners.delete(cb))

  private emit(next?: Partial<UploadSnapshot>) {
    let held = 0
    for (const p of this.items.values()) if (p.held) held++
    this.snap = { ...this.snap, pending: this.items.size - held, held, ...next }
    this.listeners.forEach((l) => l())
  }

  /** Load what an earlier visit left unsent (for this link) and start sending. */
  async init(): Promise<PendingUpload[]> {
    if (this.disposed) return []
    window.addEventListener('online', this.onOnline)
    document.addEventListener('visibilitychange', this.onVisible)
    try {
      const all = (await (await db()).getAll(STORE)) as PendingUpload[]
      // Held ones get one more try per visit (a limit may have been raised meanwhile).
      for (const p of all) if (p.token === this.token && !this.items.has(p.id)) this.items.set(p.id, { ...p, nextAt: 0, held: false })
    } catch {
      this.persist = false // private mode etc.: memory only
    }
    if (this.disposed) return []
    this.emit()
    this.kick()
    return [...this.items.values()]
  }

  /** The take still waiting to be sent for this text, if any (to play it back). */
  localClip(key: string): { data: ArrayBuffer; mime: string } | null {
    const p = this.items.get(`${this.token}|${key}`)
    return p?.kind === 'clip' && p.data ? { data: p.data, mime: p.mime ?? 'audio/webm' } : null
  }

  isPending(key: string): boolean {
    const p = this.items.get(`${this.token}|${key}`)
    return !!p && !p.held
  }

  async addClip(item: { key: string; km: string; blob: Blob; mime: string; ms: number; consent?: string }) {
    const data = await item.blob.arrayBuffer()
    this.put({ kind: 'clip', key: item.key, km: item.km, mime: item.mime, ms: item.ms, data, consent: item.consent })
  }

  /** False (and nothing queued) when a take of this text is still waiting: a skip never replaces audio. */
  addSkip(item: { key: string; km: string; reason: SkipReason; note?: string; meaning?: string }): boolean {
    if (this.items.get(`${this.token}|${item.key}`)?.kind === 'clip') return false
    this.put({ kind: 'skip', key: item.key, km: item.km, reason: item.reason, note: item.note, meaning: item.meaning })
    return true
  }

  /** Answers of this link that the server doesn't have yet. */
  waitingChecks() {
    return [...this.items.values()].filter((p): p is PendingUpload & { check: CheckInput } => !!p.check)
  }

  addCheck(key: string, check: CheckInput) {
    this.put({ kind: 'check', key, km: check.km, check })
  }

  private put(p: Omit<PendingUpload, 'id' | 'token' | 'ver' | 'at' | 'tries' | 'nextAt'>) {
    const full: PendingUpload = { ...p, id: `${this.token}|${p.key}`, token: this.token, ver: newVer(), at: Date.now(), tries: 0, nextAt: 0 }
    this.items.set(full.id, full)
    this.emit()
    if (this.persist) void db().then((d) => d.put(STORE, full)).catch(() => (this.persist = false))
    this.kick()
  }

  private remove(p: PendingUpload) {
    if (this.items.get(p.id)?.ver !== p.ver) return // replaced meanwhile: the newer one still goes
    this.items.delete(p.id)
    if (this.persist)
      void db()
        .then(async (d) => {
          const stored = (await d.get(STORE, p.id)) as PendingUpload | undefined
          if (stored?.ver === p.ver) await d.delete(STORE, p.id)
        })
        .catch(() => {})
  }

  /** Keep a refused take on the phone, out of the sending loop. */
  private hold(p: PendingUpload) {
    if (this.items.get(p.id)?.ver !== p.ver) return // replaced meanwhile: the newer one still goes
    p.held = true
    this.emit()
    if (this.persist)
      void db()
        .then(async (d) => {
          const stored = (await d.get(STORE, p.id)) as PendingUpload | undefined
          if (stored?.ver === p.ver) await d.put(STORE, { ...stored, held: true })
        })
        .catch(() => {})
  }

  /** Back online or back in the app: try everything now (except what the server refused). */
  retryNow() {
    if (this.snap.revoked) return
    for (const p of this.items.values()) if (!p.held) p.nextAt = 0
    clearTimeout(this.timer)
    this.kick()
  }

  private kick() {
    if (this.running || this.disposed || this.snap.revoked) return
    this.running = true
    void this.loop().finally(() => (this.running = false))
  }

  private async loop() {
    for (;;) {
      if (this.disposed || this.snap.revoked) return
      const next = pickNext([...this.items.values()], Date.now())
      if (!next) return this.emit({ busy: false, offline: false })
      if ('waitMs' in next) {
        clearTimeout(this.timer)
        this.timer = setTimeout(() => this.kick(), Math.max(50, next.waitMs))
        return this.emit({ busy: false })
      }
      const p = next.item
      this.emit({ busy: true })
      try {
        const res = await this.send(p)
        this.remove(p)
        this.emit({ offline: false })
        this.settled({ key: p.key, kind: p.kind, ok: true, updatedAt: res.updatedAt })
      } catch (e) {
        const status = e instanceof RecApiError ? e.status : 0
        const outcome = classifyFailure(status)
        if (outcome === 'revoked') return this.emit({ busy: false, revoked: true })
        if (outcome === 'hold') {
          this.hold(p)
          this.settled({ key: p.key, kind: p.kind, ok: false, message: e instanceof Error ? e.message : String(e) })
          continue
        }
        p.tries++
        p.nextAt = Date.now() + backoffMs(p.tries)
        this.emit({ offline: status === 0 })
      }
    }
  }

  private settled(s: Settled) {
    this.settledListeners.forEach((l) => l(s))
  }

  private async send(p: PendingUpload): Promise<{ updatedAt?: number }> {
    if (p.check) return sendCheck(this.token, p.check)
    if (p.kind === 'skip') {
      await skipClip(this.token, { key: p.key, km: p.km, reason: p.reason ?? 'other', ...(p.note && { note: p.note }), ...(p.meaning && { meaning: p.meaning }) })
      return {}
    }
    const mime = uploadMime(p.mime ?? '') ?? 'audio/webm'
    const data = await blobToBase64(new Blob([p.data ?? new ArrayBuffer(0)]))
    return uploadClip(this.token, { key: p.key, km: p.km, mime, ms: Math.round(p.ms ?? 0), data, ...(p.consent && { consent: p.consent }) })
  }

  dispose() {
    this.disposed = true
    clearTimeout(this.timer)
    window.removeEventListener('online', this.onOnline)
    document.removeEventListener('visibilitychange', this.onVisible)
    this.listeners.clear()
    this.settledListeners.clear()
  }
}
