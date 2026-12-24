// @vitest-environment node
import { mkdtempSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AdminRecorder } from '../../src/shared/api'
import { type AdminCheck, checkKey, type CheckState, textHash } from '../../src/shared/checks'
import { MAX_CHECKS_PER_RECORDER } from '../../src/server/routes/checks'
import { Browser, setup, signUp } from './helpers'

async function withLink(over: Parameters<typeof setup>[0] = {}) {
  const adminUserIds = new Set<string>()
  const ctx = setup({ adminUserIds, ...over })
  const { browser: admin, me } = await signUp(ctx.app, 'Sam')
  adminUserIds.add(me.id)
  const person = async (name: string, more = {}) => {
    const { body } = await admin.json<AdminRecorder>('POST', '/api/admin/recorders', { name, voice: 'f', ...more })
    const url = `/api/rec/${body.link.split('/record/')[1]}`
    const phone = new Browser(ctx.app, `198.51.100.${name.length}`)
    return {
      id: body.id,
      url,
      phone,
      say: (check: object) => phone.json('POST', `${url}/check`, { ...where, verdict: 'ok', ...check }),
      state: async () => (await phone.json<CheckState>('GET', `${url}/checks`)).body,
    }
  }
  const open = async () => (await admin.json<AdminCheck[]>('GET', '/api/admin/checks')).body
  return { ...ctx, admin, person, open }
}

const where = { noteId: 'where-to', km: 'ទៅណា?', en: 'Where to?' }
const KEY = checkKey('where-to', textHash(where.km, where.en))

describe('checking phrases', () => {
  it('keeps one answer per person and text, the last one', async () => {
    const { db, person, open } = await withLink()
    const srey = await person('Srey')
    expect((await srey.say({ verdict: 'change', theirs: 'ទៅណាហ្នឹង?', comment: 'warmer' })).status).toBe(200)
    expect(await open()).toMatchObject([{ recorderName: 'Srey', noteId: 'where-to', km: 'ទៅណា?', theirs: 'ទៅណាហ្នឹង?', comment: 'warmer' }])
    expect((await srey.say({ km: 'ទៅ ណា?' })).status).toBe(200) // only a space: the same text
    expect(await open()).toEqual([])
    expect(db.prepare('SELECT verdict, theirs, comment FROM checks').all()).toEqual([{ verdict: 'ok', theirs: null, comment: null }])
    expect((await srey.state()).mine).toEqual({ [KEY]: { verdict: 'ok', at: expect.any(Number) } })
  })

  it('a changed text is another one, not checked yet', async () => {
    const { person } = await withLink()
    const srey = await person('Srey')
    await srey.say({})
    await srey.say({ en: 'Where are you going?' })
    expect(Object.keys((await srey.state()).mine)).toEqual([KEY, checkKey('where-to', textHash(where.km, 'Where are you going?'))])
  })

  it('a question is another text, also about a phrase checked before; its answer counts for the phrase', async () => {
    const { person, open } = await withLink()
    const [srey, dara] = [await person('Srey'), await person('Dara B')]
    const ask = 'Natural?'
    const withAsk = checkKey('where-to', textHash(where.km, where.en, ask))
    await srey.say({})
    expect((await dara.state()).checked).toEqual([KEY]) // so the question is still open
    await dara.say({ ask, verdict: 'change', theirs: 'ទៅណាហ្នឹង?' })
    expect(await open()).toMatchObject([{ noteId: 'where-to', ask, theirs: 'ទៅណាហ្នឹង?' }])
    expect(Object.keys((await dara.state()).mine)).toEqual([withAsk]) // one answer, not two
    await srey.say({ noteId: 'other', ask })
    // Two who disagree settle nothing; one Right, nobody against it, does, for the phrase as well.
    expect((await dara.state()).checked).toEqual([checkKey('other', textHash(where.km, where.en, ask)), checkKey('other', textHash(where.km, where.en))])
  })

  it('“differently” doesn’t settle a text: the next helper is asked, first of all, and sees what was said', async () => {
    const { person } = await withLink()
    const people = [await person('A'), await person('Be'), await person('Cee'), await person('Dora')]
    const [a, b, c, d] = people
    await a.say({ verdict: 'change', theirs: 'ទៅណាហ្នឹង?' })
    expect(await b.state()).toMatchObject({ checked: [], said: { [KEY]: ['ទៅណាហ្នឹង?'] } })
    await b.say({ verdict: 'change', comment: 'too short' }) // two agree that it isn't right
    expect(await c.state()).toMatchObject({ checked: [KEY], said: {} })
    await b.say({}) // one against one: a third
    expect((await c.state()).checked).toEqual([])
    await c.say({})
    expect((await d.state()).checked).toEqual([KEY])
  })

  it('answering a question about a phrase and then the phrase is one voice, not two', async () => {
    const { person } = await withLink()
    const [a, b] = [await person('A'), await person('Be')]
    await a.say({ ask: 'Natural?', verdict: 'change', theirs: 'ទៅណាហ្នឹង?' })
    await a.say({ verdict: 'change', theirs: 'ទៅណាហ្នឹង?' })
    expect((await b.state()).checked).toEqual([])
  })

  it('what is in checked.json is settled, whatever the database says', async () => {
    const contentDir = mkdtempSync(path.join(tmpdir(), 'kd-content-'))
    writeFileSync(path.join(contentDir, 'checked.json'), JSON.stringify({ counts: {}, thanks: [], texts: [KEY] }))
    const { person } = await withLink({ contentDir })
    expect((await (await person('A')).state()).checked).toEqual([KEY])
  })

  it('tells the others what is checked, but “not sure” is still to do for them', async () => {
    const { person } = await withLink()
    const [srey, dara] = [await person('Srey'), await person('Dara B')]
    await srey.say({})
    await srey.say({ noteId: 'en-hello', km: 'សួស្តី', en: 'Hello', verdict: 'unsure' })
    expect((await dara.state()).checked).toEqual([KEY])
    expect(Object.keys((await srey.state()).mine)).toHaveLength(2)
  })

  it('hands out our questions, and none when there is no file', async () => {
    const contentDir = mkdtempSync(path.join(tmpdir(), 'kd-content-'))
    const { person } = await withLink({ contentDir })
    const srey = await person('Srey')
    expect((await srey.state()).questions).toEqual([])
    writeFileSync(path.join(contentDir, 'questions.json'), JSON.stringify([{ id: 'where-to', ask: 'Natural?' }]))
    expect(await srey.state()).toMatchObject({ questions: [{ id: 'where-to', ask: 'Natural?' }], ways: {} }) // the file as it was
    const asked = { questions: [{ id: 'where-to', ask: 'Natural?', askKm: 'ល្អទេ?', or: ['ទៅណាហ្នឹង?'] }], ways: { hello: ['ជម្រាបសួរ'] } }
    writeFileSync(path.join(contentDir, 'questions.json'), JSON.stringify(asked))
    utimesSync(path.join(contentDir, 'questions.json'), 1, 1)
    expect(await srey.state()).toMatchObject(asked)
  })

  it('a wrong or revoked link, or the en. address, is a 404', async () => {
    const { app, admin, person } = await withLink()
    const srey = await person('Srey')
    await srey.say({})
    const stranger = new Browser(app)
    expect((await stranger.fetch('GET', `/api/rec/${'x'.repeat(32)}/checks`)).status).toBe(404)
    expect((await stranger.fetch('POST', `/api/rec/${'x'.repeat(32)}/check`, { ...where, verdict: 'ok' })).status).toBe(404)
    expect((await app.request(`http://en.localhost${srey.url}/checks`, { headers: { host: 'en.localhost' } })).status).toBe(404)
    await admin.json('POST', `/api/admin/recorders/${srey.id}/revoke`, {})
    expect((await srey.phone.fetch('GET', `${srey.url}/checks`)).status).toBe(404)
    expect((await srey.say({ noteId: 'other' })).status).toBe(404)
    // What they checked still counts.
    const [row] = (await admin.json<AdminRecorder[]>('GET', '/api/admin/recorders')).body
    expect(row.checks).toEqual({ ok: 1, change: 0, unsure: 0, lastAt: expect.any(Number) })
  })

  it('one tap says what is wrong, or that the other ways are fine too; an old page sends neither', async () => {
    const { db, person, open } = await withLink()
    const people = [await person('A'), await person('Be'), await person('Cee'), await person('Dora')]
    expect((await people[0].say({ verdict: 'change', why: 'formal' })).status).toBe(200)
    expect((await people[1].say({ verdict: 'ok', why: 'all' })).status).toBe(200)
    expect((await people[2].say({})).status).toBe(200)
    expect((await people[3].say({ why: 'rude', theirs: 'អត់' })).status).toBe(200) // nonsense: Right is Right
    expect(db.prepare('SELECT verdict, why, theirs FROM checks ORDER BY id').all()).toEqual([
      { verdict: 'change', why: 'formal', theirs: null },
      { verdict: 'ok', why: 'all', theirs: null },
      { verdict: 'ok', why: null, theirs: null },
      { verdict: 'ok', why: null, theirs: null },
    ])
    expect(await open()).toMatchObject([{ why: 'formal', theirs: null, right: 3, all: 1 }])
    // "I'd say it another way", without saying how.
    await people[0].say({ verdict: 'change' })
    expect(await open()).toMatchObject([{ why: null, theirs: null, comment: null }])
    // A later answer takes the reason away again.
    await people[0].say({ verdict: 'change', theirs: 'ទៅណាហ្នឹង?' })
    expect(await open()).toMatchObject([{ why: null, theirs: 'ទៅណាហ្នឹង?' }])
  })

  it.each([
    ['a reason that isn’t on the list', { verdict: 'change', why: 'ugly' }],
    ['differently, because all are fine', { verdict: 'change', why: 'all' }],
    ['no Khmer', { km: 'hello' }],
    ['a strange id', { noteId: "x'; DROP TABLE checks" }],
    ['another verdict', { verdict: 'maybe' }],
    ['a question too long', { ask: 'x'.repeat(1001) }],
    ['too long', { km: 'ក'.repeat(1001) }],
    ['a comment too long', { verdict: 'change', comment: 'x'.repeat(501) }],
    ['differently, but the same', { verdict: 'change', theirs: where.km }],
  ])('refuses %s', async (_, check) => {
    const { db, person } = await withLink()
    expect((await (await person('Srey')).say(check)).status).toBe(400)
    expect(db.prepare('SELECT count(*) AS n FROM checks').get()).toEqual({ n: 0 })
  })

  it('stops a link at its limit, but an answer can still change', async () => {
    const { db, person } = await withLink()
    const srey = await person('Srey')
    await srey.say({})
    db.prepare(
      `WITH RECURSIVE i(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM i WHERE n < ${MAX_CHECKS_PER_RECORDER - 1})
       INSERT INTO checks (recorder_id, note_id, hash, km, en, verdict, created_at, updated_at) SELECT ?, 'n' || n, '00000000', 'ក', '', 'ok', 1, 1 FROM i`,
    ).run(srey.id)
    expect((await srey.say({ noteId: 'one-more' })).status).toBe(413)
    expect((await srey.say({ verdict: 'unsure' })).status).toBe(200)
  })

  it('Done takes one off the list, Undo brings it back, and a newer answer isn’t lost', async () => {
    const { app, admin, person, open } = await withLink()
    const srey = await person('Srey')
    await srey.say({ verdict: 'change', theirs: 'ទៅណាហ្នឹង?' })
    const [seen] = await open()
    const done = (done: boolean, updatedAt = seen.updatedAt) => admin.json('POST', `/api/admin/checks/${seen.id}/done`, { done, updatedAt })
    expect((await done(true)).status).toBe(200)
    expect(await open()).toEqual([])
    await done(false)
    expect(await open()).toHaveLength(1)
    await srey.say({ verdict: 'change', comment: 'or not' })
    expect((await done(true)).status).toBe(409)
    expect(await open()).toMatchObject([{ theirs: null, comment: 'or not' }])
    expect((await new Browser(app).fetch('GET', '/api/admin/checks')).status).toBe(404)
    expect((await new Browser(app).fetch('POST', `/api/admin/checks/${seen.id}/done`, { done: true, updatedAt: 1 })).status).toBe(404)
  })
})
