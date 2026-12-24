// @vitest-environment node
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { type AdminRecorder, type AdminRecording, type RecorderState, normKey } from '../../src/shared/api'
import type { AdminCheck } from '../../src/shared/checks'
import { recordingStore } from '../../src/server/routes/record'
import { CONSENT_VERSION, S } from '../../src/web/components/record/strings'
// @ts-expect-error a plain script (deploy/checks.sh runs it)
import { printChecks } from '../../deploy/checks-print.mjs'
import { Browser, ORIGIN, setup, signUp } from './helpers'

async function withAdmin() {
  const adminUserIds = new Set<string>()
  const ctx = setup({ adminUserIds })
  const admin = await signUp(ctx.app, 'Sam')
  adminUserIds.add(admin.me.id)
  return { ...ctx, admin: admin.browser }
}

async function withRecorder(voice: 'f' | 'm' = 'f') {
  const ctx = await withAdmin()
  const { body: recorder } = await ctx.admin.json<AdminRecorder>('POST', '/api/admin/recorders', { name: 'Srey', voice })
  const token = recorder.link.split('/record/')[1]
  return { ...ctx, recorder, token, rec: new Browser(ctx.app, '198.51.100.7') }
}

/** What each format's file starts with (the server checks it). */
const MAGIC: Record<string, number[]> = {
  'audio/webm': [0x1a, 0x45, 0xdf, 0xa3],
  'audio/mp4': [0, 0, 0, 0x20, ...Buffer.from('ftypM4A ')],
  'audio/ogg': [...Buffer.from('OggS')],
  'audio/mpeg': [...Buffer.from('ID3')],
  'audio/wav': [...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WAVE')],
}
const bytesOf = (bytes = 4000, fill = 7, mime = 'audio/webm') => {
  const b = Buffer.alloc(bytes, fill)
  Buffer.from(MAGIC[mime] ?? []).copy(b)
  return b
}
const audio = (bytes = 4000, fill = 7, mime = 'audio/webm') => bytesOf(bytes, fill, mime).toString('base64')
const clip = (km: string, over: Record<string, unknown> = {}) => {
  const mime = String(over.mime ?? 'audio/webm;codecs=opus')
  return { key: normKey(km), km, mime, ms: 1200, data: audio(4000, 7, mime.split(';')[0]), ...over }
}
const manifest = (dataDir: string) => JSON.parse(readFileSync(path.join(dataDir, 'recordings', 'manifest.json'), 'utf8'))

describe('normKey', () => {
  it('drops every kind of space (zero-width too) and keeps punctuation', () => {
    expect(normKey('សួស្តី បាទ')).toBe('សួស្តីបាទ')
    expect(normKey('ញ៉ាំ​បាយ ហើយ ?')).toBe('ញ៉ាំបាយហើយ?')
    expect(normKey('កា')).toBe('កា'.normalize('NFC'))
  })
})

describe('record mode: recorder API', () => {
  it('takes no more recordings once the disk is as full as for new accounts; learners’ answers come first', async () => {
    let free = Infinity
    const adminUserIds = new Set<string>()
    const { app } = setup({ adminUserIds }, { freeDisk: () => free })
    const admin = await signUp(app, 'Sam')
    adminUserIds.add(admin.me.id)
    const { body } = await admin.browser.json<AdminRecorder>('POST', '/api/admin/recorders', { name: 'Srey', voice: 'f' })
    const rec = new Browser(app)
    const send = () => rec.fetch('POST', `/api/rec/${body.link.split('/record/')[1]}/clip`, clip('បាទ'))
    free = 400 * 1024 * 1024
    expect((await send()).status).toBe(507)
    free = 600 * 1024 * 1024
    expect((await send()).status).toBe(200)
  })

  it('asks for bedroom talk and swearing only if the link was made that way', async () => {
    const { admin, recorder, rec } = await withRecorder()
    expect(recorder.adult).toBe(false)
    const { body } = await admin.json<AdminRecorder>('POST', '/api/admin/recorders', { name: 'Dara', voice: 'm', adult: true })
    expect(body.adult).toBe(true)
    const state = await rec.json<RecorderState>('GET', `/api/rec/${body.link.split('/record/')[1]}`)
    expect(state.body.adult).toBe(true)
  })

  it('takes “I’d rather not say this” as a reason to skip', async () => {
    const { rec, token } = await withRecorder()
    const km = 'បាទ'
    expect((await rec.json('POST', `/api/rec/${token}/skip`, { key: normKey(km), km, reason: 'rather-not' })).status).toBe(200)
    const state = await rec.json<RecorderState>('GET', `/api/rec/${token}`)
    expect(state.body.items[normKey(km)]).toMatchObject({ status: 'skipped', reason: 'rather-not' })
  })

  it('admin makes a link; the recorder sees their name, voice and nothing done yet', async () => {
    const { recorder, token, rec, config } = await withRecorder('m')
    expect(recorder).toMatchObject({ name: 'Srey', voice: 'm', revokedAt: null, counts: { ok: 0, skipped: 0, rejected: 0 }, lastAt: null })
    expect(recorder.id).toMatch(/^[0-9a-f]{12}$/)
    expect(token).toMatch(/^[A-Za-z0-9_-]{32}$/)
    expect(recorder.link).toBe(`${config.origin}/record/${token}`)
    const res = await rec.json<RecorderState>('GET', `/api/rec/${token}`)
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ name: 'Srey', voice: 'm', adult: false, items: {} })
  })

  it('works without an account, but unknown tokens, the en. host and revoked links 404', async () => {
    const { app, admin, recorder, token, rec, config } = await withRecorder()
    expect((await rec.fetch('GET', `/api/rec/${'x'.repeat(32)}`)).status).toBe(404)
    expect((await rec.fetch('GET', '/api/rec/short')).status).toBe(404)
    const en = await app.request(`http://en.localhost/api/rec/${token}`, { headers: { host: 'en.localhost' } })
    expect(en.status).toBe(404)

    expect((await rec.fetch('POST', `/api/rec/${token}/clip`, clip('ឆ្ងាញ់'))).status).toBe(200)
    expect((await admin.fetch('POST', `/api/admin/recorders/${recorder.id}/revoke`, {})).status).toBe(200)
    expect((await rec.fetch('GET', `/api/rec/${token}`)).status).toBe(404)
    expect((await rec.fetch('POST', `/api/rec/${token}/clip`, clip('ឆ្ងាញ់ ណាស់'))).status).toBe(404)
    const [listed] = (await admin.json<AdminRecorder[]>('GET', '/api/admin/recorders')).body
    expect(listed.revokedAt).toBeGreaterThan(0)
    expect(listed.counts.ok).toBe(1)
    // Revoking stops new uploads; what was recorded still counts.
    const m = manifest(config.dataDir)
    expect(m.recorders[0].revoked).toBe(true)
    expect(m.clips).toHaveLength(1)
  })

  it('stores a clip on disk, lists it, plays it back, and writes the manifest', async () => {
    const { token, rec, recorder, config } = await withRecorder()
    const km = 'ញ៉ាំ បាយ ហើយ ឬ នៅ?'
    const up = await rec.json('POST', `/api/rec/${token}/clip`, clip(km, { mime: 'audio/mp4' }))
    expect(up.status).toBe(200)
    expect(up.body).toEqual({ ok: true, updatedAt: expect.any(Number) })

    const state = (await rec.json<RecorderState>('GET', `/api/rec/${token}`)).body
    expect(state.items[normKey(km)]).toEqual({ status: 'ok', updatedAt: up.body.updatedAt })

    const all = readdirSync(path.join(config.dataDir, 'recordings', recorder.id)).sort()
    const files = all.filter((f) => !f.endsWith('.json'))
    expect(files).toHaveLength(1)
    expect(files[0]).toMatch(/^[0-9a-f]{16}-\d+\.m4a$/)
    // Beside it, what it is: usable from the files alone.
    expect(all).toEqual([files[0], `${files[0]}.json`])
    const side = JSON.parse(readFileSync(path.join(config.dataDir, 'recordings', recorder.id, `${files[0]}.json`), 'utf8'))
    expect(side).toMatchObject({ recorderId: recorder.id, voice: 'f', key: normKey(km), km, mime: 'audio/mp4', ms: 1200 })

    const play = await rec.fetch('GET', `/api/rec/${token}/clip/${encodeURIComponent(normKey(km))}`)
    expect(play.status).toBe(200)
    expect(play.headers.get('content-type')).toBe('audio/mp4')
    expect(play.headers.get('cache-control')).toBe('no-store')
    expect(Buffer.from(await play.arrayBuffer())).toEqual(bytesOf(4000, 7, 'audio/mp4'))

    const m = manifest(config.dataDir)
    expect(m.recorders).toEqual([{ id: recorder.id, name: 'Srey', voice: 'f', revoked: false }])
    expect(m.clips).toEqual([
      {
        recorderId: recorder.id,
        voice: 'f',
        key: normKey(km),
        km,
        file: `${recorder.id}/${files[0]}`,
        mime: 'audio/mp4',
        ms: 1200,
        status: 'ok',
        reason: null,
        updatedAt: up.body.updatedAt,
      },
    ])
  })

  it('a re-record replaces the row and moves the old file into old/ (audio is never deleted)', async () => {
    const { token, rec, recorder, config } = await withRecorder()
    const first = await rec.json('POST', `/api/rec/${token}/clip`, clip('ឆ្ងាញ់', { data: audio(3000, 1) }))
    const second = await rec.json('POST', `/api/rec/${token}/clip`, clip('ឆ្ងាញ់', { data: audio(5000, 2, 'audio/ogg'), mime: 'audio/ogg' }))
    expect(second.body.updatedAt).toBeGreaterThan(first.body.updatedAt)
    const dir = path.join(config.dataDir, 'recordings', recorder.id)
    expect(readdirSync(dir).filter((f) => f !== 'old').sort()).toEqual([expect.stringMatching(/\.ogg$/), expect.stringMatching(/\.ogg\.json$/)])
    expect(readdirSync(path.join(dir, 'old')).sort()).toEqual([expect.stringMatching(/\.webm$/), expect.stringMatching(/\.webm\.json$/)])
    const play = await rec.fetch('GET', `/api/rec/${token}/clip/${encodeURIComponent('ឆ្ងាញ់')}`)
    expect((await play.arrayBuffer()).byteLength).toBe(5000)
    expect(manifest(config.dataDir).clips).toHaveLength(1)
  })

  it('skips with a reason (and an optional note); a skip after a recording keeps its audio and file in the manifest', async () => {
    const { token, rec, recorder, config } = await withRecorder()
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('ឆ្ងាញ់'))
    const skip = await rec.json('POST', `/api/rec/${token}/skip`, { key: normKey('ឆ្ងាញ់'), km: 'ឆ្ងាញ់', reason: 'unnatural', note: 'we say ឆ្ងាញ់ ណាស់' })
    expect(skip.status).toBe(200)
    await rec.fetch('POST', `/api/rec/${token}/skip`, { key: normKey('បាទ'), km: 'បាទ', reason: 'other-gender' })
    const { items } = (await rec.json<RecorderState>('GET', `/api/rec/${token}`)).body
    expect(items[normKey('ឆ្ងាញ់')]).toMatchObject({ status: 'skipped', reason: 'unnatural: we say ឆ្ងាញ់ ណាស់' })
    expect(items['បាទ']).toMatchObject({ status: 'skipped', reason: 'other-gender' })
    expect(existsSync(path.join(config.dataDir, 'recordings', recorder.id, 'old'))).toBe(false)
    expect((await rec.fetch('GET', `/api/rec/${token}/clip/${encodeURIComponent('ឆ្ងាញ់')}`)).status).toBe(404)
    const clips = manifest(config.dataDir).clips as { key: string; status: string; file: string | null }[]
    expect(clips.map((c) => [c.key, c.status, c.file && existsSync(path.join(config.dataDir, 'recordings', c.file))])).toEqual([
      ['ឆ្ងាញ់', 'skipped', true],
      ['បាទ', 'skipped', null],
    ])
    expect((await rec.fetch('POST', `/api/rec/${token}/skip`, { key: 'បាទ', km: 'បាទ', reason: 'boring' })).status).toBe(400)
  })

  it('validates uploads: key, Khmer, type, size, length', async () => {
    const { token, rec } = await withRecorder()
    const post = (body: unknown) => rec.fetch('POST', `/api/rec/${token}/clip`, body)
    expect((await post(clip('ឆ្ងាញ់', { key: 'ឆ្ងាញ់ ' }))).status).toBe(400)
    expect((await post(clip('ឆ្ងាញ់', { key: 'other' }))).status).toBe(400)
    expect((await post(clip('hello'))).status).toBe(400)
    expect((await post(clip('ក'.repeat(401)))).status).toBe(400)
    expect((await post(clip('ឆ្ងាញ់', { mime: 'video/mp4' }))).status).toBe(400)
    expect((await post(clip('ឆ្ងាញ់', { ms: 100 }))).status).toBe(400)
    expect((await post(clip('ឆ្ងាញ់', { ms: 16_000 }))).status).toBe(400)
    expect((await post(clip('ឆ្ងាញ់', { data: audio(500) }))).status).toBe(400)
    expect((await post(clip('ឆ្ងាញ់', { data: '***not base64***' }))).status).toBe(400)
    // The bytes must be the claimed format (ffmpeg reads them on the maintainer's computer).
    expect((await post(clip('ឆ្ងាញ់', { data: Buffer.from('#EXTM3U\n' + 'x'.repeat(2000)).toString('base64') }))).status).toBe(400)
    expect((await post(clip('ឆ្ងាញ់', { mime: 'audio/mp4', data: audio(4000, 7, 'audio/webm') }))).status).toBe(400)
    for (const mime of ['audio/ogg', 'audio/mpeg', 'audio/wav', 'audio/mp4'])
      expect((await post(clip('ឆ្ងាញ់', { mime, data: audio(4000, 7, mime) }))).status).toBe(200)
    expect((await post(clip('ឆ្ងាញ់', { data: audio(1024 * 1024 + 10) }))).status).toBe(400)
    // A 1 MB clip (~1.37 MB of JSON) is accepted: the body limit on this route is raised for it.
    expect((await post(clip('ឆ្ងាញ់', { data: audio(1024 * 1024) }))).status).toBe(200)
  })

  it('refuses bodies over the clip limit before reading them, and other /api routes keep 1 MB', async () => {
    const { token, rec } = await withRecorder()
    const huge = await rec.fetch('POST', `/api/rec/${token}/clip`, clip('ឆ្ងាញ់', { data: 'A'.repeat(1.6 * 1024 * 1024) }))
    expect(huge.status).toBe(413)
    const skip = await rec.fetch('POST', `/api/rec/${token}/skip`, { key: 'បាទ', km: 'បាទ', reason: 'other', note: 'x'.repeat(1.2 * 1024 * 1024) })
    expect(skip.status).toBe(413)
  })

  it('needs a same-origin JSON request (the CSRF guard)', async () => {
    const { app, token } = await withRecorder()
    const res = await app.request(`/api/rec/${token}/clip`, {
      method: 'POST',
      headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
      body: JSON.stringify(clip('ឆ្ងាញ់')),
    })
    expect(res.status).toBe(403)
    const form = await app.request(`/api/rec/${token}/clip`, {
      method: 'POST',
      headers: { origin: ORIGIN, 'content-type': 'text/plain' },
      body: JSON.stringify(clip('ឆ្ងាញ់')),
    })
    expect(form.status).toBe(415)
  })
})

describe('record mode: admin API', () => {
  it('is invisible (404) to everyone but an admin', async () => {
    const { app, recorder } = await withRecorder()
    const other = await signUp(app, 'Friend')
    for (const b of [new Browser(app), other.browser]) {
      expect((await b.fetch('GET', '/api/admin/recorders')).status).toBe(404)
      expect((await b.fetch('POST', '/api/admin/recorders', { name: 'x', voice: 'f' })).status).toBe(404)
      expect((await b.fetch('POST', `/api/admin/recorders/${recorder.id}/revoke`, {})).status).toBe(404)
      expect((await b.fetch('GET', '/api/admin/recordings')).status).toBe(404)
      expect((await b.fetch('GET', `/api/admin/recordings/${recorder.id}/x/audio`)).status).toBe(404)
      expect((await b.fetch('POST', `/api/admin/recordings/${recorder.id}/x/status`, { status: 'ok' })).status).toBe(404)
    }
  })

  it('lists recorders with counts, lists and filters recordings, plays one, rejects and re-approves it', async () => {
    const { admin, token, rec, recorder, config } = await withRecorder()
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('ឆ្ងាញ់'))
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('ទៅ ណា?'))
    await rec.fetch('POST', `/api/rec/${token}/skip`, { key: 'បាទ', km: 'បាទ', reason: 'wrong' })

    const [r] = (await admin.json<AdminRecorder[]>('GET', '/api/admin/recorders')).body
    expect(r.counts).toEqual({ ok: 2, skipped: 1, rejected: 0 })
    expect(r.lastAt).toBeGreaterThan(0)

    const all = (await admin.json<AdminRecording[]>('GET', '/api/admin/recordings')).body
    expect(all.map((g) => g.key).sort()).toEqual(['ឆ្ងាញ់', 'ទៅណា?', 'បាទ'].sort())
    expect(all.map((g) => g.updatedAt)).toEqual(all.map((g) => g.updatedAt).sort((a, b) => b - a))
    expect(all.find((g) => g.key === 'បាទ')).toMatchObject({ recorderId: recorder.id, recorderName: 'Srey', voice: 'f', status: 'skipped', reason: 'wrong', ms: null })
    const skipped = (await admin.json<AdminRecording[]>('GET', '/api/admin/recordings?status=skipped')).body
    expect(skipped).toHaveLength(1)
    expect((await admin.json<AdminRecording[]>('GET', '/api/admin/recordings?limit=1')).body).toEqual([all[0]])
    expect((await admin.json<AdminRecording[]>('GET', `/api/admin/recordings?before=${all[2].updatedAt}`)).body).toEqual([])
    expect((await admin.json<AdminRecording[]>('GET', `/api/admin/recordings?recorder=${recorder.id}&before=${Date.now() + 1000}`)).body).toHaveLength(3)
    expect((await admin.fetch('GET', '/api/admin/recordings?limit=9999')).status).toBe(400)

    const key = encodeURIComponent('ទៅណា?')
    const play = await admin.fetch('GET', `/api/admin/recordings/${recorder.id}/${key}/audio`)
    expect(play.status).toBe(200)
    expect(play.headers.get('content-type')).toBe('audio/webm')

    expect((await admin.fetch('POST', `/api/admin/recordings/${recorder.id}/${key}/status`, { status: 'rejected' })).status).toBe(200)
    expect(manifest(config.dataDir).clips.find((c: { key: string }) => c.key === 'ទៅណា?').status).toBe('rejected')
    expect((await rec.json<RecorderState>('GET', `/api/rec/${token}`)).body.items['ទៅណា?'].status).toBe('rejected')
    // Recording it again makes it ok again.
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('ទៅ ណា?'))
    expect((await rec.json<RecorderState>('GET', `/api/rec/${token}`)).body.items['ទៅណា?'].status).toBe('ok')

    expect((await admin.fetch('POST', `/api/admin/recordings/${recorder.id}/បាទ/status`, { status: 'ok' })).status).toBe(409)
    expect((await admin.fetch('POST', `/api/admin/recordings/${recorder.id}/nope/status`, { status: 'ok' })).status).toBe(404)
    expect((await admin.fetch('POST', `/api/admin/recordings/${recorder.id}/${key}/status`, { status: 'skipped' })).status).toBe(400)
    expect(existsSync(path.join(config.dataDir, 'recordings', recorder.id, 'old'))).toBe(true)
  })

  it('validates new recorders', async () => {
    const { admin } = await withAdmin()
    expect((await admin.fetch('POST', '/api/admin/recorders', { name: '', voice: 'f' })).status).toBe(400)
    expect((await admin.fetch('POST', '/api/admin/recorders', { name: 'A', voice: 'x' })).status).toBe(400)
    expect((await admin.fetch('POST', '/api/admin/recorders/zzz/revoke', {})).status).toBe(404)
  })
})

describe('taking a voice out', () => {
  const folder = (dataDir: string, id: string) => path.join(dataDir, 'recordings', id)
  const takeOut = (admin: Browser, id: string) => admin.json<AdminRecorder>('POST', `/api/admin/recorders/${id}/take-out`, {})

  it('deletes every recording of theirs, approved, rejected and replaced ones, and stops the link; others keep theirs', async () => {
    const { admin, token, rec, recorder, config, db } = await withRecorder()
    const { body: dara } = await admin.json<AdminRecorder>('POST', '/api/admin/recorders', { name: 'Dara', voice: 'm' })
    await rec.fetch('POST', `/api/rec/${dara.link.split('/record/')[1]}/clip`, clip('បាទ'))
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('ឆ្ងាញ់'))
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('ឆ្ងាញ់')) // the first one is in old/
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('បាទ'))
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('ទៅ'))
    await rec.fetch('POST', `/api/rec/${token}/skip`, { key: 'ទៅ', km: 'ទៅ', reason: 'unnatural', note: 'ទៅណា' }) // keeps its audio until now
    const status = (key: string, s: string) => admin.fetch('POST', `/api/admin/recordings/${recorder.id}/${encodeURIComponent(key)}/status`, { status: s })
    await status('បាទ', 'rejected')
    await status('ឆ្ងាញ់', 'rejected')
    await status('ឆ្ងាញ់', 'ok')

    const { status: code, body } = await takeOut(admin, recorder.id)
    expect(code).toBe(200)
    expect(body).toMatchObject({ takenOutAt: expect.any(Number), revokedAt: expect.any(Number), counts: { ok: 0, rejected: 0, skipped: 1 } })
    expect(existsSync(folder(config.dataDir, recorder.id))).toBe(false)
    expect((await rec.fetch('GET', `/api/rec/${token}`)).status).toBe(404)
    expect((await admin.fetch('GET', `/api/admin/recordings/${recorder.id}/${encodeURIComponent('ឆ្ងាញ់')}/audio`)).status).toBe(404)
    expect((await status('ឆ្ងាញ់', 'ok')).status).toBe(404) // nothing to approve again

    const m = manifest(config.dataDir)
    expect(m.takenOut).toEqual({ [recorder.id]: body.takenOutAt })
    // Why they skipped a phrase is no recording, and still a correction.
    expect(m.clips.filter((c: { recorderId: string }) => c.recorderId === recorder.id)).toMatchObject([{ key: 'ទៅ', status: 'skipped', file: null, reason: 'unnatural: ទៅណា' }])
    expect(db.prepare('SELECT COUNT(*) AS n FROM checks WHERE recorder_id = ?').get(recorder.id)).toEqual({ n: 1 })

    const listed = (await admin.json<AdminRecorder[]>('GET', '/api/admin/recorders')).body
    expect(listed.find((r) => r.id === dara.id)).toMatchObject({ takenOutAt: null, revokedAt: null, counts: { ok: 1 } })
    expect(readdirSync(folder(config.dataDir, dara.id))).toHaveLength(2)
  })

  it('twice is the same as once, and a revoked link’s voice can go too', async () => {
    const { admin, token, rec, recorder, config } = await withRecorder()
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('បាទ'))
    const { body: revoked } = await admin.json<AdminRecorder>('POST', `/api/admin/recorders/${recorder.id}/revoke`, {})
    const first = await takeOut(admin, recorder.id)
    const second = await takeOut(admin, recorder.id)
    expect([first.status, second.status]).toEqual([200, 200])
    expect(second.body).toEqual(first.body)
    expect(second.body.revokedAt).toBe(revoked.revokedAt)
    expect(existsSync(folder(config.dataDir, recorder.id))).toBe(false)
    expect((await takeOut(admin, 'zzz')).status).toBe(404)
    expect((await takeOut(admin, '0123456789ab')).status).toBe(404)
    expect((await takeOut(new Browser(rec.app), recorder.id)).status).toBe(404) // not an admin
  })

  it('what they recorded offline meanwhile isn’t taken any more, not even a clip that is just coming in', async () => {
    const { app, admin, token, rec, recorder, config, db } = await withRecorder()
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('បាទ'))
    // The first half of this clip is here when the voice is taken out.
    const json = new TextEncoder().encode(JSON.stringify(clip('ឆ្ងាញ់')))
    let send!: ReadableStreamDefaultController<Uint8Array>
    const body = new ReadableStream<Uint8Array>({ start: (c) => void (send = c) })
    send.enqueue(json.slice(0, 1000))
    const coming = app.request(new Request(`${ORIGIN}/api/rec/${token}/clip`, { method: 'POST', headers: { origin: ORIGIN, 'content-type': 'application/json', 'content-length': String(json.length) }, body, duplex: 'half' } as RequestInit))
    await new Promise((r) => setTimeout(r, 20))
    await takeOut(admin, recorder.id)
    send.enqueue(json.slice(1000))
    send.close()
    expect((await coming).status).toBe(404)
    expect((await rec.fetch('POST', `/api/rec/${token}/clip`, clip('ទៅ'))).status).toBe(404)
    expect(existsSync(folder(config.dataDir, recorder.id))).toBe(false)
    expect(db.prepare('SELECT COUNT(*) AS n FROM recordings').get()).toEqual({ n: 0 })
  })

  it('holds after an older database was put back, or a crash halfway', async () => {
    const { app, admin, token, rec, recorder, config, db } = await withRecorder()
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('បាទ'))
    const row = db.prepare('SELECT * FROM recordings').get() as Record<string, string | number | null>
    const { body } = await takeOut(admin, recorder.id)
    // Last night's database: the link works, the clip is listed.
    db.prepare('UPDATE recorders SET revoked_at = NULL').run()
    db.prepare(`INSERT INTO recordings (${Object.keys(row).join(', ')}) VALUES (${Object.keys(row).fill('?').join(', ')})`).run(...Object.values(row))
    mkdirSync(folder(config.dataDir, recorder.id))
    recordingStore(db, config.dataDir).finishTakingOut() // at every start
    expect(existsSync(folder(config.dataDir, recorder.id))).toBe(false)
    expect((await new Browser(app).fetch('GET', `/api/rec/${token}`)).status).toBe(404)
    expect(manifest(config.dataDir)).toMatchObject({ takenOut: { [recorder.id]: body.takenOutAt }, clips: [] })
  })

  it('goes by taken-out.json also for somebody a new database doesn’t know', async () => {
    const { admin, config, db } = await withAdmin()
    mkdirSync(folder(config.dataDir, '0123456789ab'), { recursive: true })
    writeFileSync(path.join(config.dataDir, 'recordings', 'taken-out.json'), '{"0123456789ab": 1}') // by hand (deck/khmer/STYLE.md "Recordings")
    recordingStore(db, config.dataDir).finishTakingOut()
    expect(existsSync(folder(config.dataDir, '0123456789ab'))).toBe(false)
    expect(manifest(config.dataDir).takenOut).toEqual({ '0123456789ab': 1 })
    expect((await admin.fetch('GET', '/api/admin/recorders')).status).toBe(200)
  })

  it('makes room for the others’ recordings again', async () => {
    const { admin, token, rec, recorder, config, db } = await withRecorder()
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('បាទ'))
    const store = recordingStore(db, config.dataDir)
    expect(store.usedBytes()).toBeGreaterThan(4000)
    await takeOut(admin, recorder.id)
    expect(store.usedByRecorder(recorder.id)).toBe(0)
    expect(store.usedBytes()).toBeLessThan(2000) // the lists
  })
})

describe('what a recorder agreed to', () => {
  it('is kept with their row from the first recording on, and with each clip', async () => {
    const { admin, token, rec, recorder, config } = await withRecorder()
    expect(recorder.consent).toBeNull()
    const me = async () => (await admin.json<AdminRecorder[]>('GET', '/api/admin/recorders')).body[0]
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('បាទ')) // an app from before
    expect((await me()).consent).toBeNull()
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('ឆ្ងាញ់', { consent: '2026-12-23' }))
    const first = (await me()).consent!
    expect(first).toEqual({ version: '2026-12-23', at: expect.any(Number) })
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('ទៅ', { consent: '2026-12-23' }))
    expect((await me()).consent).toEqual(first) // the day they said yes
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('មក', { consent: '2027-02-01' }))
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('ណា', { consent: '2026-12-23' })) // waited on the phone
    expect((await me()).consent!.version).toBe('2027-02-01')
    expect((await rec.fetch('POST', `/api/rec/${token}/clip`, clip('ណា', { consent: 'yes' }))).status).toBe(400)
    const dir = path.join(config.dataDir, 'recordings', recorder.id)
    const kept = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(path.join(dir, f), 'utf8')).consent)
    expect(kept.map(String).sort()).toEqual(['2026-12-23', '2026-12-23', '2026-12-23', '2027-02-01', 'undefined'])
  })

  it('a changed text gets a new date', () => {
    // Changed a word? Give CONSENT_VERSION today's date, then put the new fingerprint here.
    const text = createHash('sha256').update(JSON.stringify(S.consent)).digest('hex').slice(0, 12)
    expect({ [CONSENT_VERSION]: text }).toEqual({ '2026-12-23': 'fbe80c2b7e70' })
  })
})

describe('a skip because the phrase is wrong', () => {
  it('is on the list of what Khmer speakers would say differently, until they record it after all', async () => {
    const { admin, token, rec, db } = await withRecorder()
    const skip = (over: object) => rec.fetch('POST', `/api/rec/${token}/skip`, { key: 'ទៅណា?', km: 'ទៅ ណា?', meaning: 'Where to?', ...over })
    const open = async () => (await admin.json<AdminCheck[]>('GET', '/api/admin/checks')).body
    expect((await skip({ reason: 'unnatural', note: 'ទៅណាហ្នឹង?' })).status).toBe(200)
    expect(await open()).toMatchObject([{ recorderName: 'Srey', km: 'ទៅ ណា?', en: 'Where to?', comment: 'Skipped while recording: nobody says it like this. ទៅណាហ្នឹង?' }])
    // As deploy/checks.sh gets it: a text of its own, so never "changed since".
    const row = db.prepare("SELECT k.*, 'Srey' AS name FROM checks k").get()
    const list = printChecks([row], { decks: [], questions: [] })
    expect(list).not.toContain('[')
    expect(list).toContain('1 said differently')

    await skip({ reason: 'wrong' })
    expect(await open()).toMatchObject([{ comment: 'Skipped while recording: the Khmer is wrong.' }])
    await skip({ reason: 'rather-not' })
    expect(await open()).toEqual([])
    await skip({ reason: 'wrong' })
    await rec.fetch('POST', `/api/rec/${token}/clip`, clip('ទៅ ណា?'))
    expect(await open()).toEqual([])
  })
})

describe('record mode: the page', () => {
  it('/record/<token> is a client route: the server hands back the app page', async () => {
    const webDir = mkdtempSync(path.join(tmpdir(), 'kd-web-'))
    writeFileSync(path.join(webDir, 'index.html'), '<!doctype html><html lang="en"><head></head><body>app</body></html>')
    const { app } = setup({ webDir })
    const res = await app.request(`/record/${'A'.repeat(32)}`, { headers: { accept: 'text/html' } })
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('app')
  })
})
