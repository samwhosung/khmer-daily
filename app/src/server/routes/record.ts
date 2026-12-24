import { createHash, randomBytes } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { type Context, Hono } from 'hono'
import { z } from 'zod'
import {
  type AdminRecorder,
  type AdminRecording,
  RECORD_LIMITS,
  RECORD_MIMES,
  type RecordMime,
  type RecorderState,
  type RecordingStatus,
  type RecordVoice,
  type SkipReason,
  normKey,
} from '../../shared/api'
import { CHECK_LIMITS, textHash } from '../../shared/checks'
import { courseForHost } from '../../shared/content'
import type { AppDeps } from '../app'
import type { Config } from '../config'
import { type Db, tx } from '../db'
import { MIN_FREE_FOR_ACCOUNTS } from '../disk'
import { type AppEnv, HttpError, readJson, requireAdmin } from '../http'
import { checkCounts } from './checks'

// Record mode (ARCHITECTURE.md "Record mode"): native speakers record the app's Khmer on their
// phones from a private link, no account. Audio lands in DATA_DIR/recordings/<recorderId>/, and
// manifest.json beside it lists every row; deploy/recordings.sh pulls the lot to deck/recorded/
// (never in git), where deck/build.py uses a recording instead of TTS. A re-record moves the old file
// into <recorderId>/old/. Audio is deleted in one case only: somebody takes their voice back (takeOut).

export const MAX_CLIPS_PER_RECORDER = 6000
/** Refuse new uploads once all recordings together pass this (a small server's disk fills up quickly). */
export const MAX_RECORDINGS_BYTES = 2 * 1024 ** 3
/** One link's share of that, old/ included: a leaked link re-recording one text can't fill the disk. */
export const MAX_RECORDER_BYTES = 250 * 1024 ** 2
/** POST /api/rec/:token/clip body: 1 MB of audio is ~1.37 MB as base64, plus the JSON around it. */
export const CLIP_BODY_LIMIT = 1.5 * 1024 * 1024

const EXT: Record<RecordMime, string> = {
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
}
const KHMER = /[ក-៿᧠-᧿]/
export const TOKEN_RE = /^[A-Za-z0-9_-]{32}$/
const ID_RE = /^[0-9a-f]{12}$/
const BASE64_RE = /^[A-Za-z0-9+/]*={0,2}$/

const baseMime = (mime: string) => mime.split(';')[0].trim().toLowerCase()

/**
 * The bytes really are the claimed kind of audio (magic numbers). deck/build.py hands these files
 * to ffmpeg on the maintainer's computer, so nothing else (a playlist, another container) may get in.
 */
export function looksLike(mime: RecordMime, b: Buffer): boolean {
  const at = (off: number, ascii: string) => b.subarray(off, off + ascii.length).toString('latin1') === ascii
  switch (mime) {
    case 'audio/webm':
      return b.length > 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3
    case 'audio/mp4':
      return at(4, 'ftyp')
    case 'audio/ogg':
      return at(0, 'OggS')
    case 'audio/mpeg':
      return at(0, 'ID3') || (b.length > 2 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0)
    case 'audio/wav':
      return at(0, 'RIFF') && at(8, 'WAVE')
  }
}

interface RecorderRow {
  id: string
  token: string
  name: string
  voice: RecordVoice
  adult: number
  created_at: number
  revoked_at: number | null
  consent: string | null
  consent_at: number | null
  /** 1: /help made it by itself (help.ts). It can only check phrases. */
  open: number
}

interface RecordingRow {
  recorder_id: string
  key: string
  km: string
  mime: string | null
  file: string | null
  bytes: number | null
  ms: number | null
  status: RecordingStatus
  reason: string | null
  created_at: number
  updated_at: number
}

const khmerText = z
  .string()
  .transform((s) => s.normalize('NFC').trim())
  .pipe(z.string().min(1).max(RECORD_LIMITS.maxKmChars).regex(KHMER, 'must contain Khmer'))

/** key must be exactly normKey(km): one recording per text, whichever screen it came from. */
const keyed = <T extends { key: string; km: string }>(v: T, ctx: z.RefinementCtx) => {
  if (v.key !== normKey(v.km)) ctx.addIssue({ code: 'custom', path: ['key'], message: 'key must be normKey(km)' })
}

const clipInput = z
  .object({
    key: z.string().min(1).max(RECORD_LIMITS.maxKmChars),
    km: khmerText,
    mime: z.string().max(100).refine((m) => (RECORD_MIMES as readonly string[]).includes(baseMime(m)), 'unsupported audio type'),
    ms: z.number().int().min(RECORD_LIMITS.minMs).max(RECORD_LIMITS.maxMs),
    data: z.string().max(Math.ceil(RECORD_LIMITS.maxBytes / 3) * 4 + 4),
    consent: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  })
  .superRefine(keyed)

const skipInput = z
  .object({
    key: z.string().min(1).max(RECORD_LIMITS.maxKmChars),
    km: khmerText,
    reason: z.enum(['unnatural', 'wrong', 'other-gender', 'rather-not', 'other']),
    note: z.string().trim().max(RECORD_LIMITS.maxNote).optional(),
    meaning: z.string().trim().max(CHECK_LIMITS.maxText).optional(),
  })
  .superRefine(keyed)

/** Reasons to skip that say the phrase itself is wrong. Such a skip is an answer like "I'd say it differently" (routes/checks.ts). */
const SAYS_ITS_WRONG: Partial<Record<SkipReason, string>> = {
  unnatural: 'nobody says it like this',
  wrong: 'the Khmer is wrong',
}
/** Its id in `checks`: a text of its own, because one line of a phrase or a single word is no phrase's whole text. */
const skipCheckId = (key: string) => `q-${textHash(key, 'skipped')}`

const forgetSkipCheck = (db: Db, recorderId: string, key: string) =>
  void db.prepare('DELETE FROM checks WHERE recorder_id = ? AND note_id = ?').run(recorderId, skipCheckId(key))

function dirBytes(dir: string): number {
  let total = 0
  let entries: import('node:fs').Dirent[]
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return 0
  }
  for (const e of entries) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) total += dirBytes(p)
    else if (e.isFile()) total += statSync(p).size
  }
  return total
}

/** The recordings folder, its manifest and the disk guard: shared by the recorder and admin routes. */
export class RecordingStore {
  readonly dir: string
  private bytes: number | null = null
  private recorderBytes = new Map<string, number>()

  constructor(
    private db: Db,
    dataDir: string,
  ) {
    this.dir = path.join(dataDir, 'recordings')
  }

  /** Bytes under recordings/, counted once and then kept up to date. */
  usedBytes(): number {
    this.bytes ??= dirBytes(this.dir)
    return this.bytes
  }

  /** Bytes one recorder's folder holds (old/ included), counted once and then kept up to date. */
  usedByRecorder(recorderId: string): number {
    let n = this.recorderBytes.get(recorderId)
    if (n == null) this.recorderBytes.set(recorderId, (n = dirBytes(path.join(this.dir, recorderId))))
    return n
  }

  /**
   * Writes a new clip and, beside it, <file>.json saying what it is (so the audio stays usable
   * from the files alone, even moved into old/ or missing from a manifest). Returns its path
   * relative to recordings/.
   */
  writeClip(recorderId: string, key: string, mime: RecordMime, data: Buffer, now: number, meta: Record<string, unknown>): string {
    const rel = `${recorderId}/${createHash('sha1').update(key).digest('hex').slice(0, 16)}-${now}.${EXT[mime]}`
    mkdirSync(path.join(this.dir, recorderId), { recursive: true })
    writeFileSync(path.join(this.dir, rel), data, { flag: 'wx' })
    const side = Buffer.from(JSON.stringify({ ...meta, recorderId, key, mime, file: rel, bytes: data.byteLength, createdAt: now }))
    try {
      writeFileSync(path.join(this.dir, `${rel}.json`), side, { flag: 'wx' })
    } catch (err) {
      console.error(`recordings: could not write ${rel}.json`, err)
    }
    const added = data.byteLength + side.byteLength
    this.bytes = this.usedBytes() + added
    this.recorderBytes.set(recorderId, this.usedByRecorder(recorderId) + added)
    return rel
  }

  /** Moves a replaced clip (and its .json) into <recorderId>/old/ (never deleted). */
  retire(rel: string | null): void {
    if (!rel) return
    const [recorderId, name] = rel.split('/')
    for (const [from, to] of [
      [rel, name],
      [`${rel}.json`, `${name}.json`],
    ]) {
      try {
        mkdirSync(path.join(this.dir, recorderId, 'old'), { recursive: true })
        renameSync(path.join(this.dir, from), path.join(this.dir, recorderId, 'old', to))
      } catch (err) {
        if (from === rel || (err as NodeJS.ErrnoException).code !== 'ENOENT') console.error(`recordings: could not move ${from} aside`, err)
      }
    }
  }

  read(rel: string): Buffer | null {
    try {
      return readFileSync(path.join(this.dir, rel))
    } catch {
      return null
    }
  }

  /**
   * Whose voice was taken out, and when. A file beside the audio, not a column: a database restored from
   * last night's copy has forgotten it, and this must still hold then.
   */
  takenOut(): Record<string, number> {
    try {
      return JSON.parse(readFileSync(path.join(this.dir, 'taken-out.json'), 'utf8')) as Record<string, number>
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return {}
      throw err
    }
  }

  /**
   * "Take this voice out": every recording of this person is deleted, replaced ones too, and their link
   * stops. What they said about the phrases stays: the reasons for skipping and the checks hold no voice.
   * Written down first, so that a crash halfway is finished at the next start (finishTakingOut).
   */
  takeOut(recorderId: string, now = Date.now()): void {
    const all = this.takenOut()
    if (!all[recorderId]) this.writeJson('taken-out.json', { ...all, [recorderId]: now })
    tx(this.db, () => {
      this.db.prepare('UPDATE recorders SET revoked_at = COALESCE(revoked_at, ?) WHERE id = ?').run(now, recorderId)
      this.db.prepare("DELETE FROM recordings WHERE recorder_id = ? AND status <> 'skipped'").run(recorderId)
      this.db.prepare('UPDATE recordings SET mime = NULL, file = NULL, bytes = NULL, ms = NULL WHERE recorder_id = ?').run(recorderId)
    })
    rmSync(path.join(this.dir, recorderId), { recursive: true, force: true })
    this.bytes = null
    this.recorderBytes.delete(recorderId)
    this.writeManifest()
  }

  /** At start and once a day (index.ts): whoever was taken out stays out, also after an older database was put back. */
  finishTakingOut(): void {
    for (const id of Object.keys(this.takenOut())) this.takeOut(id)
  }

  /** Write + rename, so nobody ever reads half a file. */
  private writeJson(name: string, value: unknown): void {
    mkdirSync(this.dir, { recursive: true })
    const file = path.join(this.dir, name)
    const tmp = `${file}.${process.pid}.tmp`
    writeFileSync(tmp, JSON.stringify(value, null, 1))
    renameSync(tmp, file)
  }

  /** Rewrites manifest.json, which deploy/recordings.sh reads. */
  writeManifest(): void {
    const recorders = this.db.prepare('SELECT id, name, voice, revoked_at FROM recorders WHERE open = 0 ORDER BY created_at').all() as {
      id: string
      name: string
      voice: RecordVoice
      revoked_at: number | null
    }[]
    const voices = new Map(recorders.map((r) => [r.id, r.voice]))
    const rows = this.db.prepare('SELECT * FROM recordings ORDER BY recorder_id, updated_at').all() as unknown as RecordingRow[]
    const manifest = {
      generatedAt: Date.now(),
      takenOut: this.takenOut(),
      recorders: recorders.map((r) => ({ id: r.id, name: r.name, voice: r.voice, revoked: r.revoked_at != null })),
      clips: rows.map((r) => ({
        recorderId: r.recorder_id,
        voice: voices.get(r.recorder_id),
        key: r.key,
        km: r.km,
        file: r.file,
        mime: r.mime,
        ms: r.ms,
        status: r.status,
        reason: r.reason,
        updatedAt: r.updated_at,
      })),
    }
    this.writeJson('manifest.json', manifest)
  }
}

const stores = new WeakMap<Db, RecordingStore>()
/** One store per database, so the recorder and admin routes share the byte count. */
export function recordingStore(db: Db, dataDir: string): RecordingStore {
  let s = stores.get(db)
  if (!s) stores.set(db, (s = new RecordingStore(db, dataDir)))
  return s
}

function audioResponse(c: Context<AppEnv>, store: RecordingStore, row: RecordingRow | undefined) {
  const data = row?.file ? store.read(row.file) : null
  if (!row || !data) throw new HttpError(404, 'Not found')
  return c.body(new Uint8Array(data), 200, {
    'Content-Type': baseMime(row.mime ?? 'application/octet-stream'),
    'Cache-Control': 'no-store',
    'Content-Length': String(data.byteLength),
  })
}

/**
 * Whose link this is. The token in the path is the only credential (no account, no cookie); an unknown or
 * revoked token is a plain 404. The links are Khmer Daily's: the en. host 404s. `open`: a link from /help will do.
 */
export function recorderOf(db: Db, c: Context<AppEnv>, { open = false } = {}): RecorderRow {
  const token = c.req.param('token') ?? ''
  if (courseForHost((c.req.header('host') ?? '').replace(/:\d+$/, '')) === 'en' || !TOKEN_RE.test(token)) throw new HttpError(404, 'Not found')
  const row = db.prepare('SELECT * FROM recorders WHERE token = ?').get(token) as RecorderRow | undefined
  // On /help a 404 gets them a new link; one that was switched off should stay so.
  if (open && row?.open && row.revoked_at != null) throw new HttpError(410, 'This link was turned off')
  if (!row || row.revoked_at != null || (row.open && !open)) throw new HttpError(404, 'Not found')
  c.header('Cache-Control', 'no-store')
  c.header('Referrer-Policy', 'no-referrer')
  return row
}

/** /api/rec/:token/*: the recorder's own API. */
export function recordRoutes({ db, config, freeDisk }: AppDeps) {
  const store = recordingStore(db, config.dataDir)
  const r = new Hono<AppEnv>()
  const recorder = (c: Context<AppEnv>) => recorderOf(db, c)

  r.get('/rec/:token', (c) => {
    const rec = recorder(c)
    const rows = db.prepare('SELECT key, status, reason, updated_at FROM recordings WHERE recorder_id = ?').all(rec.id) as {
      key: string
      status: RecordingStatus
      reason: string | null
      updated_at: number
    }[]
    const items: RecorderState['items'] = {}
    for (const row of rows) items[row.key] = { status: row.status, ...(row.reason && { reason: row.reason }), updatedAt: row.updated_at }
    const body: RecorderState = { name: rec.name, voice: rec.voice, adult: rec.adult === 1, items }
    return c.json(body)
  })

  r.post('/rec/:token/clip', async (c) => {
    recorder(c)
    const input = await readJson(c, clipInput)
    const rec = recorder(c) // again: the link may have been turned off while the clip was coming in
    const mime = baseMime(input.mime) as RecordMime
    if (!BASE64_RE.test(input.data)) throw new HttpError(400, 'Invalid request: data must be base64')
    const data = Buffer.from(input.data, 'base64')
    if (data.byteLength < RECORD_LIMITS.minBytes) throw new HttpError(400, 'The recording is empty or too short')
    if (data.byteLength > RECORD_LIMITS.maxBytes) throw new HttpError(413, 'The recording is too big')
    if (!looksLike(mime, data)) throw new HttpError(400, `Invalid request: the data is not ${mime}`)

    const existing = db.prepare('SELECT * FROM recordings WHERE recorder_id = ? AND key = ?').get(rec.id, input.key) as
      | RecordingRow
      | undefined
    if (!existing) {
      const { n } = db.prepare('SELECT COUNT(*) AS n FROM recordings WHERE recorder_id = ?').get(rec.id) as { n: number }
      if (n >= MAX_CLIPS_PER_RECORDER) throw new HttpError(413, 'This link has reached its limit of recordings')
    }
    // Learners come first: recordings stop before new accounts would. The recorder's phone keeps the clip and tries again.
    if (freeDisk() < MIN_FREE_FOR_ACCOUNTS || store.usedBytes() + data.byteLength > MAX_RECORDINGS_BYTES)
      throw new HttpError(507, 'The server is out of room for recordings')
    if (store.usedByRecorder(rec.id) + data.byteLength > MAX_RECORDER_BYTES)
      throw new HttpError(507, 'This link has used up its room for recordings')

    const now = Math.max(Date.now(), (existing?.updated_at ?? 0) + 1)
    const file = store.writeClip(rec.id, input.key, mime, data, now, { voice: rec.voice, km: input.km, ms: input.ms, consent: input.consent })
    tx(db, () => {
      db.prepare(
        `INSERT INTO recordings (recorder_id, key, km, mime, file, bytes, ms, status, reason, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'ok', NULL, ?, ?)
         ON CONFLICT (recorder_id, key) DO UPDATE SET km = excluded.km, mime = excluded.mime, file = excluded.file,
           bytes = excluded.bytes, ms = excluded.ms, status = 'ok', reason = NULL, updated_at = excluded.updated_at`,
      ).run(rec.id, input.key, input.km, mime, file, data.byteLength, input.ms, now, now)
      // The newest text they agreed to. A clip from before that may come in later (it waited on the phone).
      if (input.consent)
        db.prepare('UPDATE recorders SET consent = ?, consent_at = ? WHERE id = ? AND (consent IS NULL OR consent < ?)').run(input.consent, now, rec.id, input.consent)
      forgetSkipCheck(db, rec.id, input.key)
    })
    store.retire(existing?.file ?? null)
    store.writeManifest()
    return c.json({ ok: true as const, updatedAt: now })
  })

  r.post('/rec/:token/skip', async (c) => {
    recorder(c)
    const input = await readJson(c, skipInput)
    const rec = recorder(c)
    const existing = db.prepare('SELECT * FROM recordings WHERE recorder_id = ? AND key = ?').get(rec.id, input.key) as
      | RecordingRow
      | undefined
    if (!existing) {
      const { n } = db.prepare('SELECT COUNT(*) AS n FROM recordings WHERE recorder_id = ?').get(rec.id) as { n: number }
      if (n >= MAX_CLIPS_PER_RECORDER) throw new HttpError(413, 'This link has reached its limit of recordings')
    }
    const now = Math.max(Date.now(), (existing?.updated_at ?? 0) + 1)
    const reason = input.note ? `${input.reason}: ${input.note}` : input.reason
    // A skip over a recording keeps the row's file (only the status changes): the audio stays
    // where it is and in the manifest, and the build ignores it because it isn't ok.
    tx(db, () => {
      db.prepare(
        `INSERT INTO recordings (recorder_id, key, km, mime, file, bytes, ms, status, reason, created_at, updated_at)
         VALUES (?, ?, ?, NULL, NULL, NULL, NULL, 'skipped', ?, ?, ?)
         ON CONFLICT (recorder_id, key) DO UPDATE SET status = 'skipped', reason = excluded.reason, updated_at = excluded.updated_at`,
      ).run(rec.id, input.key, input.km, reason, now, now)
      // A Khmer speaker's correction: it belongs on the list deploy/checks.sh prints, too.
      forgetSkipCheck(db, rec.id, input.key)
      const wrong = SAYS_ITS_WRONG[input.reason]
      if (wrong)
        db.prepare(
          `INSERT INTO checks (recorder_id, note_id, hash, km, en, verdict, comment, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'change', ?, ?, ?)`,
        ).run(
          rec.id,
          skipCheckId(input.key),
          textHash(input.km, input.meaning ?? ''),
          input.km,
          input.meaning ?? '',
          `Skipped while recording: ${wrong}.${input.note ? ` ${input.note}` : ''}`,
          now,
          now,
        )
    })
    store.writeManifest()
    return c.json({ ok: true as const, updatedAt: now })
  })

  r.get('/rec/:token/clip/:key', (c) => {
    const rec = recorder(c)
    const row = db.prepare('SELECT * FROM recordings WHERE recorder_id = ? AND key = ?').get(rec.id, c.req.param('key')) as
      | RecordingRow
      | undefined
    return audioResponse(c, store, row?.status === 'skipped' ? undefined : row)
  })

  return r
}

const recorderLink = (config: Config, token: string) => `${config.origin}/record/${token}`

/** /api/admin/recorders, /api/admin/recordings: making links and listening to what came in. Admins only. */
export function recordAdminRoutes({ db, config }: AppDeps) {
  const store = recordingStore(db, config.dataDir)
  const r = new Hono<AppEnv>()
  r.use('/admin/*', async (c, next) => {
    requireAdmin(c, config)
    await next()
  })

  const adminRecorder = (row: RecorderRow, takenOut = store.takenOut()): AdminRecorder => {
    const counts = { ok: 0, skipped: 0, rejected: 0 }
    const rows = db.prepare('SELECT status, COUNT(*) AS n FROM recordings WHERE recorder_id = ? GROUP BY status').all(row.id) as {
      status: RecordingStatus
      n: number
    }[]
    for (const { status, n } of rows) counts[status] = n
    const { lastAt } = db.prepare('SELECT MAX(updated_at) AS lastAt FROM recordings WHERE recorder_id = ?').get(row.id) as {
      lastAt: number | null
    }
    return {
      id: row.id,
      name: row.name,
      voice: row.voice,
      adult: row.adult === 1,
      link: recorderLink(config, row.token),
      createdAt: row.created_at,
      revokedAt: row.revoked_at,
      takenOutAt: takenOut[row.id] ?? null,
      consent: row.consent ? { version: row.consent, at: row.consent_at! } : null,
      counts,
      lastAt,
      checks: checkCounts(db, row.id),
    }
  }

  r.get('/admin/recorders', (c) => {
    const rows = db.prepare('SELECT * FROM recorders WHERE open = 0 ORDER BY created_at DESC').all() as unknown as RecorderRow[]
    c.header('Cache-Control', 'no-store')
    const takenOut = store.takenOut()
    return c.json(rows.map((row) => adminRecorder(row, takenOut)))
  })

  r.post('/admin/recorders', async (c) => {
    const { name, voice, adult } = await readJson(
      c,
      z.object({ name: z.string().trim().min(1).max(60), voice: z.enum(['f', 'm']), adult: z.boolean().default(false) }),
    )
    const row: RecorderRow = {
      id: randomBytes(6).toString('hex'),
      token: randomBytes(24).toString('base64url'),
      name,
      voice,
      adult: adult ? 1 : 0,
      created_at: Date.now(),
      revoked_at: null,
      consent: null,
      consent_at: null,
      open: 0,
    }
    db.prepare('INSERT INTO recorders (id, token, name, voice, adult, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      row.id,
      row.token,
      row.name,
      row.voice,
      row.adult,
      row.created_at,
    )
    store.writeManifest()
    return c.json(adminRecorder(row))
  })

  r.post('/admin/recorders/:id/revoke', (c) => {
    const id = c.req.param('id')
    if (!ID_RE.test(id)) throw new HttpError(404, 'Not found')
    const res = db.prepare('UPDATE recorders SET revoked_at = COALESCE(revoked_at, ?) WHERE id = ?').run(Date.now(), id)
    if (!res.changes) throw new HttpError(404, 'Not found')
    store.writeManifest()
    return c.json(adminRecorder(db.prepare('SELECT * FROM recorders WHERE id = ?').get(id) as unknown as RecorderRow))
  })

  // Can be asked for again: a second time finds nothing left and changes nothing.
  r.post('/admin/recorders/:id/take-out', (c) => {
    const id = c.req.param('id')
    const row = () => db.prepare('SELECT * FROM recorders WHERE id = ?').get(id) as RecorderRow | undefined
    if (!ID_RE.test(id) || !row()) throw new HttpError(404, 'Not found')
    store.takeOut(id)
    return c.json(adminRecorder(row()!))
  })

  r.get('/admin/recordings', (c) => {
    const q = z
      .object({
        recorder: z.string().regex(ID_RE).optional(),
        status: z.enum(['ok', 'rejected', 'skipped']).optional(),
        limit: z.coerce.number().int().min(1).max(500).default(100),
        before: z.coerce.number().int().positive().optional(),
      })
      .safeParse(c.req.query())
    if (!q.success) throw new HttpError(400, `Invalid request: ${z.prettifyError(q.error)}`)
    const { recorder, status, limit, before } = q.data
    const where: string[] = []
    const args: (string | number)[] = []
    if (recorder) where.push('g.recorder_id = ?'), args.push(recorder)
    if (status) where.push('g.status = ?'), args.push(status)
    if (before) where.push('g.updated_at < ?'), args.push(before)
    const rows = db
      .prepare(
        `SELECT g.recorder_id, r.name, r.voice, g.key, g.km, g.status, g.reason, g.ms, g.updated_at
         FROM recordings g JOIN recorders r ON r.id = g.recorder_id
         ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
         ORDER BY g.updated_at DESC, g.recorder_id, g.key LIMIT ?`,
      )
      .all(...args, limit) as {
      recorder_id: string
      name: string
      voice: RecordVoice
      key: string
      km: string
      status: RecordingStatus
      reason: string | null
      ms: number | null
      updated_at: number
    }[]
    const body: AdminRecording[] = rows.map((g) => ({
      recorderId: g.recorder_id,
      recorderName: g.name,
      voice: g.voice,
      key: g.key,
      km: g.km,
      status: g.status,
      reason: g.reason,
      ms: g.ms,
      updatedAt: g.updated_at,
    }))
    c.header('Cache-Control', 'no-store')
    return c.json(body)
  })

  const recording = (c: Context<AppEnv>) =>
    db.prepare('SELECT * FROM recordings WHERE recorder_id = ? AND key = ?').get(c.req.param('recorderId') ?? '', c.req.param('key') ?? '') as
      | RecordingRow
      | undefined

  r.get('/admin/recordings/:recorderId/:key/audio', (c) => audioResponse(c, store, recording(c)))

  r.post('/admin/recordings/:recorderId/:key/status', async (c) => {
    const { status } = await readJson(c, z.object({ status: z.enum(['ok', 'rejected']) }))
    const row = recording(c)
    if (!row) throw new HttpError(404, 'Not found')
    if (!row.file || row.status === 'skipped') throw new HttpError(409, 'A skipped phrase has no recording to approve or reject')
    const now = Math.max(Date.now(), row.updated_at + 1)
    db.prepare('UPDATE recordings SET status = ?, reason = NULL, updated_at = ? WHERE recorder_id = ? AND key = ?').run(
      status,
      now,
      row.recorder_id,
      row.key,
    )
    store.writeManifest()
    return c.json({ ok: true as const, updatedAt: now })
  })

  return r
}
