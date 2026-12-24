// @vitest-environment node
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AdminRecorder } from '../../src/shared/api'
import type { CheckItem, HelpPile } from '../../src/shared/checkQueue'
import { type AdminCheck, type AdminHelpers, askAgain, checkKey, type CheckState, type HelpInfo, showable, textHash } from '../../src/shared/checks'
import { housekeeping } from '../../src/server/housekeeping'
import { MAX_CHECKS_PER_OPEN_LINK, MAX_OPEN_CHECKS } from '../../src/server/routes/checks'
import { COUNTED_EVERY_MS, LINKS_PER_ADDRESS, LINKS_PER_DAY, PILE } from '../../src/server/routes/help'
import { Browser, setup, signUp } from './helpers'

const note = (id: string, pos: number, more = {}) => ({ id, pos, km: `ខ្មែរ ${id}`, r: id, en: `English ${id}`, ctx: 'anyone', dir: 'L', audio: `${id}.mp3`, ...more })
const NOTES = [note('sos', 90, { topic: 'health' }), note('rude', 0, { adult: true }), ...Array.from({ length: 80 }, (_, i) => note(`n${i}`, i + 1))]

function content(files: Record<string, unknown> = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'kd-content-'))
  const deck = { version: '1', emergency: [{ label: 'x', notes: ['sos'] }], notes: NOTES }
  const hers = { ...deck, notes: NOTES.map((n) => (n.id === 'n3' ? { ...n, km: 'ចាស' } : n)) }
  const all = { 'deck.json': deck, 'deck-woman.json': hers, 'deck-en.json': { version: 'e', course: 'en', notes: [note('en-a', 0)] }, ...files }
  for (const [f, body] of Object.entries(all)) writeFileSync(path.join(dir, f), JSON.stringify(body))
  return dir
}

async function start(over: Parameters<typeof setup>[0] = {}, deps: Parameters<typeof setup>[1] = {}) {
  const adminUserIds = new Set<string>()
  const ctx = setup({ adminUserIds, contentDir: content(), ...over }, deps)
  const { browser: admin, me } = await signUp(ctx.app)
  adminUserIds.add(me.id)
  let n = 0
  const on = (token: string, phone: Browser) => {
    const url = `/api/rec/${token}`
    return {
      token,
      url,
      phone,
      id: (ctx.db.prepare('SELECT id FROM recorders WHERE token = ?').get(token) as { id: string }).id,
      /** A little later: what everybody has said is counted once in a while. */
      pile: async (q = '') => {
        vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + COUNTED_EVERY_MS })
        return (await phone.json<HelpPile>('GET', `${url}/pile${q}`)).body
      },
      say: (item: Pick<CheckItem, 'noteId' | 'lines'>, more = {}) =>
        phone.json('POST', `${url}/check`, { noteId: item.noteId, km: item.lines.map((l) => l.km).join('\n'), en: item.lines.map((l) => l.en).join('\n'), verdict: 'ok', ...more }),
    }
  }
  /** Somebody opens /help and taps Start. */
  const stranger = async () => {
    const phone = new Browser(ctx.app, `198.51.100.${++n}`)
    const { body } = await phone.json<{ token: string }>('POST', '/api/help', {})
    return on(body.token, phone)
  }
  const known = async (name: string) => {
    const { body } = await admin.json<AdminRecorder>('POST', '/api/admin/recorders', { name, voice: 'f' })
    return on(body.link.split('/record/')[1], new Browser(ctx.app, `203.0.113.${++n + 50}`))
  }
  return { ...ctx, admin, stranger, known }
}
const ids = (items: CheckItem[]) => items.map((i) => i.noteId)

afterEach(() => void vi.useRealTimers())

describe('/help: checking phrases without knowing anybody', () => {
  it('a tap makes a link that can check and nothing else', async () => {
    const { stranger, db, admin, config } = await start()
    const s = await stranger()
    expect(s.token).toMatch(/^[\w-]{32}$/)
    for (const what of ['', '/checks']) expect((await s.phone.fetch('GET', s.url + what)).status).toBe(404)
    for (const what of ['clip', 'skip']) expect((await s.phone.fetch('POST', `${s.url}/${what}`, {})).status).toBe(404)
    expect((await admin.json<AdminRecorder[]>('GET', '/api/admin/recorders')).body).toEqual([])
    // It never gets into the list the voices are built from.
    await admin.json('POST', '/api/admin/recorders', { name: 'Srey', voice: 'f' })
    expect(JSON.parse(readFileSync(path.join(config.dataDir, 'recordings/manifest.json'), 'utf8')).recorders).toMatchObject([{ name: 'Srey' }])
    expect(db.prepare('SELECT name, open FROM recorders ORDER BY open').all()).toEqual([{ name: 'Srey', open: 0 }, { name: '', open: 1 }])
  })

  it('everybody gets the same first texts, in another order: the emergency phrases among them, nothing for adults', async () => {
    const { stranger } = await start()
    const [a, b] = [await stranger(), await stranger()]
    const { items, mine } = await a.pile()
    expect(items).toHaveLength(PILE)
    expect(mine).toEqual({})
    expect(ids(items)).toContain('sos')
    expect(ids(items)).toContain('n0')
    expect(ids(items)).not.toContain('rude')
    expect(ids(items).filter((i) => i === 'n3')).toHaveLength(2) // a man's words and a woman's
    const other = ids((await b.pile()).items)
    expect([...other].sort()).toEqual(ids(items).sort())
    expect(items[0]).toMatchObject({ key: expect.stringMatching(/#[0-9a-f]{8}$/), lines: [{ km: expect.any(String), en: expect.any(String), audio: expect.any(String) }] })
    expect(ids((await a.pile('?course=en')).items)).toEqual(['en-a'])
  })

  it('every second one is a question with other ways to choose from, the first ones of each; the others stay with helpers we know', async () => {
    const question = (id: string, more = {}) => ({ id, ask: `Situation ${id}`, askKm: 'អ្នកចង់ទៅ។', or: ['ទៅហើយ'], ...more })
    const questions = [question('n79'), question('n78', { or: undefined }), question('rude'), question('en-a'), { km: 'ថ្មី', en: 'new', ask: 'x', askKm: 'ក', or: ['ខ'] }, ...Array.from({ length: 40 }, (_, i) => question(`n${i + 30}`))]
    const { stranger, known } = await start({ contentDir: content({ 'questions.json': { questions, ways: { n0: ['ទៅសិន'], n79: ['x'] } } }) })
    const people = [await stranger(), await stranger(), await stranger(), await stranger()]
    const { items } = await people[0].pile()
    expect(items).toHaveLength(PILE)
    expect(items.map((i) => !!i.or)).toEqual(items.map((_, i) => i % 2 === 0))
    const asked = ids(items.filter((i) => i.or))
    expect(asked).toEqual(expect.arrayContaining(['n79', 'n30', 'n57']))
    expect(asked).not.toContain('n58') // the 31st
    for (const no of ['rude', 'en-a']) expect(ids(items)).not.toContain(no)
    const n0 = items.find((i) => i.noteId === 'n0')!
    expect(n0).toMatchObject({ ways: ['ទៅសិន'] })
    expect(n0.ask).toBeUndefined()
    const n79 = items.find((i) => i.noteId === 'n79')!
    expect(n79).toMatchObject({ ask: 'Situation n79', askKm: 'អ្នកចង់ទៅ។', or: ['ទៅហើយ'] })
    expect((await people[0].pile('?course=en')).items).toMatchObject([{ noteId: 'en-a', or: ['ទៅហើយ'] }])
    // Three who choose ours settle the question and the phrase.
    for (const p of people.slice(0, 3)) expect((await p.say(n79, { ask: n79.ask })).status).toBe(200)
    expect(ids((await people[3].pile()).items)).not.toContain('n79')
    const srey = await known('Srey')
    const { checked } = (await srey.phone.json<CheckState>('GET', `${srey.url}/checks`)).body
    expect(checked.sort()).toEqual([n79.key, checkKey('n79', textHash(n79.lines[0].km, n79.lines[0].en))].sort())
  })

  it('nobody is asked about yes as the others say it: a woman would call បាទ wrong', async () => {
    const deck = { version: '1', notes: [note('yes-male', 0), note('yes-female', 1), note('n0', 2)] }
    const { stranger } = await start({ contentDir: content({ 'deck.json': deck, 'deck-woman.json': deck }) })
    const s = await stranger()
    expect(ids((await s.pile()).items)).toEqual(['n0'])
    // Unless a friend asks: then it comes, and says whose yes it is.
    const { items } = await s.pile('?p=yes-male')
    expect(ids(items)).toEqual(['yes-male', 'n0'])
    expect(items[0].learner).toBe('man')
  })

  it('a mobile network full of helpers isn’t stopped: checking has a limit per minute of its own', async () => {
    const { app, stranger } = await start()
    const [s, t] = [await stranger(), await stranger()]
    const { items } = await s.pile()
    const one = new Browser(app, '192.0.2.77')
    const send = (url: string) => one.fetch('POST', `${url}/check`, { noteId: items[0].noteId, km: items[0].lines[0].km, en: items[0].lines[0].en, verdict: 'ok' })
    for (let i = 0; i < 200; i++) expect((await send(i % 2 ? s.url : t.url)).status).toBe(200)
    // Recording keeps its own, whatever was checked from there.
    const last = async () => (await one.fetch('POST', `${s.url}/skip`, {})).status
    for (let i = 0; i < 120; i++) expect(await last()).not.toBe(429)
    expect(await last()).toBe(429)
    expect((await send(s.url)).status).toBe(200)
  })

  it('goes on after what they have answered, and what three agree on makes room for the next', async () => {
    const { stranger } = await start()
    const people = [await stranger(), await stranger(), await stranger(), await stranger()]
    const { items } = await people[0].pile()
    const [x] = items
    expect((await people[0].say(x)).status).toBe(200)
    const next = await people[0].pile()
    expect(next.items.map((i) => i.key)).not.toContain(x.key)
    expect(next.items).toHaveLength(PILE)
    expect(next.mine).toEqual({ [x.key]: { verdict: 'ok', at: expect.any(Number) } })
    await people[1].say(x)
    expect((await people[3].pile()).items.map((i) => i.key)).toContain(x.key)
    await people[2].say(x)
    expect((await people[3].pile()).items.map((i) => i.key)).not.toContain(x.key)
  })

  it('a friend’s phrase comes first, though everybody has agreed on it; one for adults doesn’t', async () => {
    const { stranger, known } = await start()
    const s = await stranger()
    const far = (await s.pile('?p=n70')).items
    expect(far[0].noteId).toBe('n70')
    expect(far).toHaveLength(PILE + 1)
    await (await known('Srey')).say(far[0])
    expect((await s.pile('?p=n70')).items[0].noteId).toBe('n70')
    expect(ids((await s.pile('?p=n3')).items).slice(0, 2)).toEqual(['n3', 'n3'])
    expect(ids((await s.pile('?p=rude')).items)).not.toContain('rude')
  })

  it('a stranger’s “differently” is for a helper we know, who sees it if it can be shown', async () => {
    const { stranger, known, admin } = await start()
    const [s, t, srey] = [await stranger(), await stranger(), await known('Srey')]
    const { items } = await s.pile()
    const [x, y] = items
    await s.say(x, { verdict: 'change', theirs: 'ខ្ញុំថាអញ្ចេះ' })
    await s.say(y, { verdict: 'change', theirs: 'ខ្មែរ t.me/spam' })
    const state = (await srey.phone.json<CheckState>('GET', `${srey.url}/checks`)).body
    expect(state.said).toEqual({ [x.key]: ['ខ្ញុំថាអញ្ចេះ'], [y.key]: [] })
    expect(JSON.stringify(await t.pile())).not.toContain('ខ្ញុំថាអញ្ចេះ')
    // Also when it's the phrase a friend asks about, and then once, not twice.
    const asked = (await srey.pile(`?p=${x.noteId}`)).items.filter((i) => i.key === x.key)
    expect(asked).toMatchObject([{ others: ['ខ្ញុំថាអញ្ចេះ'] }])
    // To us, both; with the name from the thank-you list, if there is one.
    await s.phone.json('POST', `${s.url}/thanks`, { name: '  Bopha   K ' })
    const open = async () => (await admin.json<AdminCheck[]>('GET', '/api/admin/checks')).body
    expect(await open()).toMatchObject([{ recorderName: 'Bopha K', open: true }, { recorderName: 'Bopha K', open: true }])
    // Dealt with: it stands in nobody's way.
    const row = (await open()).find((c) => c.noteId === x.noteId && c.km === x.lines[0].km)!
    await admin.json('POST', `/api/admin/checks/${row.id}/done`, { done: true, updatedAt: row.updatedAt })
    expect((await srey.phone.json<CheckState>('GET', `${srey.url}/checks`)).body.said).toEqual({ [y.key]: [] })
  })

  it('switched off: its answers don’t count, and it doesn’t get a new link by itself', async () => {
    const { stranger, admin } = await start()
    const people = [await stranger(), await stranger(), await stranger(), await stranger()]
    const [x] = (await people[0].pile()).items
    for (const p of people.slice(0, 3)) await p.say(x)
    const keys = async () => (await people[3].pile()).items.map((i) => i.key)
    expect(await keys()).not.toContain(x.key)
    expect((await admin.json('POST', `/api/admin/recorders/${people[0].id}/revoke`, {})).status).toBe(200)
    expect(await keys()).toContain(x.key)
    expect((await people[0].phone.fetch('GET', `${people[0].url}/pile`)).status).toBe(410)
    expect((await people[0].say(x)).status).toBe(410)
  })

  it('/admin: who they are, and trusting one makes one Right enough', async () => {
    const { app, stranger, admin } = await start()
    const [a, b] = [await stranger(), await stranger()]
    await stranger() // opened, never answered
    const { items } = await a.pile()
    await a.say(items[0])
    await a.say(items[1], { verdict: 'unsure' })
    await b.say(items[2])
    await a.phone.json('POST', `${a.url}/thanks`, { name: 'Bopha' })
    const helpers = async () => (await admin.json<AdminHelpers>('GET', '/api/admin/helpers')).body
    expect(await helpers()).toMatchObject({ people: 2, answers: 3, list: [{ id: a.id, thanks: 'Bopha', checks: { ok: 1, change: 0, unsure: 1 } }, { id: b.id, thanks: null }] })
    expect((await admin.json('POST', `/api/admin/helpers/${a.id}/trust`, { name: 'Bopha', voice: 'f' })).status).toBe(200)
    expect((await helpers()).people).toBe(1)
    expect((await b.pile()).items.map((i) => i.key)).not.toContain(items[0].key)
    expect((await admin.json<AdminRecorder[]>('GET', '/api/admin/recorders')).body).toMatchObject([{ id: a.id, name: 'Bopha', checks: { ok: 1 } }])
    expect((await admin.json('POST', `/api/admin/helpers/${a.id}/trust`, { name: 'x', voice: 'f' })).status).toBe(404)
    for (const [method, url] of [['GET', '/api/admin/helpers'], ['POST', `/api/admin/helpers/${b.id}/trust`]] as const)
      expect((await new Browser(app).fetch(method, url, method === 'POST' ? { name: 'x', voice: 'f' } : undefined)).status).toBe(404)
  })

  it('has limits: links per address and day, answers per link and in all, room on the disk', async () => {
    const { app, db, stranger } = await start()
    const crowd = new Browser(app, '192.0.2.9')
    // A whole mobile network, over a few minutes (there is a limit per minute too).
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() - 3_600_000 })
    for (let i = 0; i < LINKS_PER_ADDRESS; i++) {
      if (i % 100 === 99) vi.advanceTimersByTime(60_000)
      expect((await crowd.fetch('POST', '/api/help', {})).status).toBe(200)
    }
    vi.advanceTimersByTime(60_000)
    expect((await crowd.fetch('POST', '/api/help', {})).status).toBe(429)
    vi.useRealTimers()
    const s = await stranger()
    const [x, y] = (await s.pile()).items
    await s.say(x)
    const fill = (n: number, id: string) =>
      db.prepare(
        `WITH RECURSIVE i(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM i WHERE n < ?)
         INSERT INTO checks (recorder_id, note_id, hash, km, en, verdict, created_at, updated_at) SELECT ?, 'z' || n, '00000000', 'ក', '', 'ok', 1, 1 FROM i`,
      ).run(n, id)
    fill(MAX_CHECKS_PER_OPEN_LINK - 1, s.id)
    expect((await s.say(y)).status).toBe(413)
    expect((await s.say(x, { verdict: 'unsure' })).status).toBe(200) // changing one is fine
    const t = await stranger()
    fill(MAX_OPEN_CHECKS, (db.prepare('SELECT id FROM recorders WHERE id NOT IN (?, ?)').get(s.id, t.id) as { id: string }).id)
    expect((await t.say(y)).status).toBe(413)
    db.prepare(`WITH RECURSIVE i(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM i WHERE n < ?) INSERT INTO recorders (id, token, name, voice, open, created_at) SELECT 'i' || n, 't' || n, '', 'f', 1, ? FROM i`).run(LINKS_PER_DAY, Date.now())
    expect((await new Browser(app, '192.0.2.10').fetch('POST', '/api/help', {})).status).toBe(429)
    const full = await setup({}, { freeDisk: () => 1 })
    expect((await new Browser(full.app).fetch('POST', '/api/help', {})).status).toBe(429)
  }, 30_000) // 100,000 rows

  it('links nobody answered with go after a week; the others, and those we made, stay', async () => {
    const { db, stranger, known } = await start()
    const [a, b, k] = [await stranger(), await stranger(), await known('Srey')]
    await a.say((await a.pile()).items[0])
    housekeeping(db, Date.now() + 6 * 86_400_000)
    expect(db.prepare('SELECT COUNT(*) AS n FROM recorders').get()).toEqual({ n: 3 })
    housekeeping(db, Date.now() + 8 * 86_400_000)
    expect((db.prepare('SELECT id FROM recorders').all() as { id: string }[]).map((r) => r.id).sort()).toEqual([a.id, k.id].sort())
    expect((await b.phone.fetch('GET', `${b.url}/pile`)).status).toBe(404)
    // Its phone gets the same link once more, for the answers it may still have. A link somebody has isn't given out again.
    const make = async (token: string) => (await b.phone.json<{ token: string }>('POST', '/api/help', { token })).body.token
    expect(await make(b.token)).toBe(b.token)
    expect((await b.pile()).items).toHaveLength(PILE)
    for (const t of [a.token, k.token]) expect(await make(t)).not.toBe(t)
    expect((await b.phone.fetch('POST', '/api/help', { token: 'short' })).status).toBe(400)
  })

  it('shows how much is checked and who helped, and is complete without that file', async () => {
    const counts = { km: { first: [40, 300], all: [52, 5000] } }
    const { app } = await start({ contentDir: content({ 'checked.json': { counts, thanks: ['Dara'], texts: ['n1#00000000'] } }) })
    const info = async (a: typeof app) => (await new Browser(a).json<HelpInfo>('GET', '/api/help')).body
    expect(await info(app)).toEqual({ counts, thanks: ['Dara'] })
    expect(await info(setup().app)).toEqual({ counts: {}, thanks: [] })
  })

  it('without a deck there is nothing to check, and nothing breaks', async () => {
    const { stranger } = await start({ contentDir: mkdtempSync(path.join(tmpdir(), 'kd-content-')) })
    expect(await (await stranger()).pile('?p=n1')).toEqual({ items: [], mine: {} })
  })
})

describe('who is asked about a text (decisions/0022)', () => {
  const t = (knownOk = 0, knownChange = 0, openOk = 0, openChange = 0) => ({ known: { ok: knownOk, change: knownChange }, open: { ok: openOk, change: openChange } })
  it.each([
    // tally, a helper we know, a stranger
    ['nobody yet', t(), true, true],
    ['one we know: right', t(1), false, false],
    ['one we know: differently', t(0, 1), true, true],
    ['one against one', t(1, 1), true, true],
    ['two agree on differently', t(0, 2), false, false],
    ['two to one', t(2, 1), false, false],
    ['right, but a stranger objects', t(1, 0, 0, 1), true, true],
    ['two strangers: right', t(0, 0, 2), true, true],
    ['three strangers: right', t(0, 0, 3), false, false],
    ['three strangers, one objects', t(0, 0, 2, 1), true, false],
    ['three strangers: right, one we know: differently', t(0, 1, 3), true, false],
  ])('%s', (_, tally, known, open) => {
    expect([askAgain(tally, true), askAgain(tally, false)]).toEqual([known, open])
  })

  it('what a stranger wrote is shown only if it is a Khmer phrase and nothing else', () => {
    for (const ok of ['ទៅណាហ្នឹង?', 'អស់ 15,000 រៀល', 'ខ្ញុំរស់នៅ Phnom Penh']) expect(showable(ok), ok).toBe(true)
    for (const no of ['hello', 'ខ្មែរ https://x.y', 'ខ្មែរ facebook.com/abc', 'ខ្មែរ 012 345 678', 'ខ្មែរ ០១២៣៤៥៦៧៨', 'ខ្មែរ @dara', 'ក'.repeat(201)]) expect(showable(no), no).toBe(false)
  })
})

it('checkKey is what the ledger’s lines become in checked.json', () => expect(checkKey('a', '0e41e37a')).toBe('a#0e41e37a'))
