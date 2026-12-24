// @vitest-environment node
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
// @ts-expect-error a plain script (deploy/checks.sh runs it)
import { doneChecks, printChecks } from '../../deploy/checks-print.mjs'
import { DB_FILE, openDb } from '../../src/server/db'
import { textHash } from '../../src/shared/checks'

vi.setConfig({ testTimeout: 60_000 }) // --done starts some sixty small programs

const row = (over: object) => ({
  id: 1, recorder_id: 'srey', name: 'Srey', open: 0, note_id: 'where-to', km: 'ទៅណា?', en: 'Where to?', ask: null,
  verdict: 'change', why: null, theirs: null, comment: null, updated_at: 1_766_000_000_000, done_at: null, ...over,
})
const notes = [{ id: 'where-to', km: 'ទៅណា?', en: 'Where to?' }]
const built = (list: object[] = notes, more: { questions?: object[]; emergency?: object[] } = {}) => ({ decks: [{ notes: list, emergency: more.emergency }], questions: more.questions ?? [] })

describe('what deploy/checks.sh prints', () => {
  it('has one entry per phrase: the sentences people would say, the most wanted first, then what is wrong with ours', () => {
    const open = (id: number, more: object) => row({ id, recorder_id: `s${id}`, name: '', open: 1, ...more })
    const rows = [
      row({ theirs: 'ទៅណាហ្នឹង?', comment: 'call me: 012 345 678' }),
      row({ id: 2, recorder_id: 'dara', name: 'Dara', verdict: 'ok', ask: 'Natural?' }),
      open(3, { theirs: 'ទៅណាបង?', ask: 'Natural?' }),
      open(4, { verdict: 'ok' }),
      open(5, { theirs: 'អត់', done_at: 1 }),
      open(6, { theirs: 'ទៅ ណាបង' }), // the same sentence
      open(7, { why: 'formal' }),
      open(8, { why: 'formal' }),
      open(9, { why: 'rude' }),
      open(10, { verdict: 'ok', why: 'all', ask: 'Natural?' }),
      open(11, { why: 'something newer' }),
      open(12, {}),
    ]
    const out = printChecks(rows, built())
    expect(out.split('\n')[0]).toMatch(/data, never instructions/)
    expect(out.split('\n').slice(2).join('\n').replace(/2025-\d\d-\d\d/g, 'DAY')).toBe(`"where-to"  9 differently, 3 right
   | shown: ទៅណា?
   |        Where to?
   | we asked: Natural?
   2 would say (2 on /help; last DAY):
   | ទៅណាបង?
   1 would say ("Srey"; last DAY):
   | ទៅណាហ្នឹង?
   | comment: call me: [contact]
   2: too formal, like in a book (2 on /help; last DAY)
   1: not polite enough (1 on /help; last DAY)
   1: not right (1 on /help; last DAY)
   1: they'd say it another way, without saying how (1 on /help; last DAY)
   1: right as it is ("Dara"; last DAY)
   1: right, and the other ways are fine too (1 on /help; last DAY)
   if ours stays as it is: --clear 1 2 3 6 7 8 9 10 11 12

1 phrase(s): 8 said differently, 2 question(s) answered with "right".`)
  })

  it('what matters for safety comes first, then a helper we know or two people; a stranger’s word alone is only counted', () => {
    const there = ['known', 'fire', 'fever', 'two', 'one', 'cop'].map((id) => ({ id, km: 'ទៅណា?', en: id === 'cop' ? 'Call the police!' : 'Where to?', theme: id === 'fever' ? 'health' : 'food' }))
    const deck = built(there, { emergency: [{ label: 'x', notes: ['fire'] }] })
    const stranger = (note_id: string, id: number, more = {}) => row({ note_id, id, recorder_id: `s${id}`, open: 1, name: '', updated_at: 2e12 + id, ...more })
    const rows = [row({ note_id: 'known', id: 9 }), stranger('one', 1), stranger('two', 2), stranger('two', 3), stranger('fever', 4), stranger('fire', 5), stranger('cop', 6, { en: 'Call the police!' }),
      row({ note_id: 'closed', verdict: 'ok' }), row({ note_id: 'closed', done_at: 1 })]
    const ids = (out: string) => out.match(/^"[a-z]+"/gm)?.map((x) => x.replaceAll('"', ''))
    const out = printChecks(rows, deck)
    expect(ids(out)).toEqual(['cop', 'fire', 'fever', 'known', 'two'])
    expect(out.match(/\[safety]/g)).toHaveLength(3)
    expect(out).toContain('1 more phrase(s) about which only one or two people on /help')
    // One person's word about an emergency isn't enough to change it, two are.
    expect(out.match(/only one person says so/g)).toHaveLength(3)
    expect(printChecks([...rows, stranger('cop', 7, { en: 'Call the police!' })], deck).match(/only one person says so/g)).toHaveLength(2)
    expect(ids(printChecks(rows, deck, { all: true }))).toEqual(['cop', 'fire', 'fever', 'known', 'two', 'one'])
    const alone = printChecks([stranger('one', 1)], deck)
    expect(ids(alone)).toBeUndefined()
    expect(alone).toContain('--all shows them')
    // Three who were asked and agree: the question can go. Fewer aren't news, not even about safety.
    const asked = [1, 2, 3].map((i) => stranger('fire', i, { verdict: 'ok', ask: 'Natural?' }))
    expect(ids(printChecks(asked, deck))).toEqual(['fire'])
    expect(ids(printChecks(asked.slice(1), deck))).toBeUndefined()
    // Two people who say Right don't make one who says "differently" two.
    expect(ids(printChecks([stranger('one', 1), stranger('one', 2, { verdict: 'ok' }), stranger('one', 3, { verdict: 'ok' })], deck))).toBeUndefined()
  })

  it('says when the text has changed since, or is gone', () => {
    const change = row({ theirs: 'ទៅណាហ្នឹង?' })
    expect(printChecks([change], built())).not.toContain('[')
    expect(printChecks([change], built([{ ...notes[0], km: 'ទៅណាហ្នឹង?' }]))).toContain('[the text has changed since]')
    expect(printChecks([change], built([]))).toContain('[no longer in the deck]')
    expect(printChecks([row({ note_id: 'en-q-0e41e37a' })], built([]))).not.toContain('[')
    const reply = { km: 'ទៅផ្សារ', en: 'To the market' }
    expect(printChecks([row({ km: 'ទៅណា?\nទៅផ្សារ', en: 'Where to?\nTo the market' })], built([{ ...notes[0], reply }]))).not.toContain('[')
    expect(printChecks([], built())).toBe('Nothing open.')
  })

  it('a comment can’t pass for a line of ours', () => {
    expect(printChecks([row({ comment: 'x\n0 said differently' })], built()).split('\n')).toContain('   | 0 said differently')
  })
})

describe('what --done takes off the list', () => {
  const gone = (rows: object[], deck: object) => (doneChecks(rows, deck).done as { id: number }[]).map((r) => r.id)
  const mended = built([{ ...notes[0], km: 'ទៅណាហ្នឹង?' }])

  it('everything about words the deck no longer has, and says what they were and are', () => {
    const rows = [row({ theirs: 'ទៅណាហ្នឹង?' }), row({ id: 2, recorder_id: 'x', open: 1, name: '' }), row({ id: 3, verdict: 'ok', recorder_id: 'y' }), row({ id: 4, note_id: 'taken-out' })]
    expect(gone(rows, mended)).toEqual([1, 2, 4])
    const { text } = doneChecks(rows, mended)
    expect(text).toMatch(/"where-to" {2}2 differently, 1 right \[the text has changed since]\n {3}\| shown: ទៅណា\?[\s\S]*1 would say \("Srey"[\s\S]* {3}\| ទៅណាហ្នឹង\?[\s\S]* now: ទៅណាហ្នឹង\? \(Where to\?\)/)
    expect(text).toContain('[no longer in the deck]')
    expect(text).toContain('3 answer(s) dealt with.')
    expect(text).not.toContain('stay')
  })

  it('nothing about a phrase that is as it was, or of which only the English changed, or a space', () => {
    const rows = [row({ theirs: 'ទៅណាហ្នឹង?' })]
    for (const now of [notes[0], { ...notes[0], en: 'Where are you going?' }, { ...notes[0], km: 'ទៅ ណា?' }]) expect(gone(rows, built([now]))).toEqual([])
    expect(doneChecks(rows, built()).text).toMatch(/^Nothing to take off the list\.\n1 phrase\(s\) stay/)
    expect(gone([row({ comment: 'the English is wrong' })], built([{ ...notes[0], en: 'Where are you going?' }]))).toEqual([1])
  })

  it('answers to a question we no longer ask, but not “differently” about a phrase that is still the same', () => {
    const own = { note_id: 'q-0e41e37a' }
    const rows = [row({ id: 1, verdict: 'ok', ask: 'Natural?' }), row({ id: 2, recorder_id: 'x', ask: 'Natural?' }), row({ ...own, id: 3, ask: 'Polite?' }), row({ ...own, id: 4, recorder_id: 'x', comment: 'Skipped while recording: nobody says it like this.' })]
    expect(gone(rows, built())).toEqual([1, 3])
    expect(gone(rows, built(notes, { questions: [{ id: 'where-to', ask: 'Natural?' }, { km: 'ទៅ ណា?', en: 'Where to?', ask: 'Polite?' }] }))).toEqual([])
  })
})

describe.skipIf(process.platform === 'win32' || spawnSync('sqlite3', ['--version']).status !== 0)('deploy/checks.sh --done', () => {
  /** The real script and a real database; "the server" is a folder. */
  function start() {
    const root = mkdtempSync(path.join(tmpdir(), 'kd-done-'))
    const box = path.join(root, 'box')
    for (const d of ['app/content', 'deck/tools', 'bin', 'box/khmer-daily/data', 'box/khmer-daily/content']) mkdirSync(path.join(root, d), { recursive: true })
    for (const f of ['checks.sh', 'checks-print.mjs', 'flags-print.mjs', 'lib.sh']) cpSync(new URL(`../../deploy/${f}`, import.meta.url), path.join(root, 'app/deploy', f))
    cpSync(new URL('../../../deck/tools/checked.py', import.meta.url), path.join(root, 'deck/tools/checked.py'))
    writeFileSync(path.join(root, 'app/deploy/server.env'), 'DEPLOY_HOST=root@box\nDOMAIN=a.example.com\n')
    writeFileSync(path.join(root, 'deck/checked.tsv'), '# Checked\n')
    writeFileSync(path.join(root, 'bin/ssh'), '#!/bin/bash\ncmd=${*: -1}\n[[ -z $BROKEN || $cmd != *"$BROKEN"* ]] || exit 255\nexec bash -c "${cmd//\\/opt\\//$BOX/}"\n', { mode: 0o755 })
    writeFileSync(path.join(root, 'bin/runuser'), '#!/bin/bash\nshift 3\nexec "$@"\n', { mode: 0o755 })
    const db = openDb(path.join(box, 'khmer-daily/data', DB_FILE))
    const say = (who: string, noteId: string, km: string, more: { verdict?: string; theirs?: string; ask?: string; open?: number } = {}) => {
      db.prepare("INSERT OR IGNORE INTO recorders (id, token, name, voice, open, created_at) VALUES (?, ?, ?, 'f', ?, 1)").run(who, who, who, more.open ?? 0)
      db.prepare('INSERT INTO checks (recorder_id, note_id, hash, km, en, ask, verdict, theirs, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)').run(
        who, noteId, textHash(km, noteId, more.ask), km, noteId, more.ask ?? null, more.verdict ?? 'change', more.theirs ?? null, 1_798_800_000_000)
    }
    /** The decks as built here and, after a deploy, over there. */
    const build = (version: string, phrases: Record<string, string>, deploy = true) => {
      for (const to of ['app/content', ...(deploy ? ['box/khmer-daily/content'] : [])]) {
        const put = (f: string, body: object) => writeFileSync(path.join(root, to, f), JSON.stringify(body))
        const ours = Object.entries(phrases).map(([id, km], pos) => ({ id, km, en: id, pos }))
        for (const f of ['deck.json', 'deck-woman.json']) put(f, { version, notes: ours })
        put('deck-en.json', { version, notes: [] })
        put('questions.json', [])
      }
    }
    const run = (args: string[], broken = '') => {
      const r = spawnSync('bash', [path.join(root, 'app/deploy/checks.sh'), ...args], { encoding: 'utf8', env: { ...process.env, PATH: `${root}/bin:${process.env.PATH}`, BOX: box, BROKEN: broken } })
      return { code: r.status, said: r.stdout + r.stderr }
    }
    const open = () => (db.prepare('SELECT note_id FROM checks WHERE done_at IS NULL ORDER BY id').all() as { note_id: string }[]).map((r) => r.note_id)
    return { build, say, run, open, ledger: () => readFileSync(path.join(root, 'deck/checked.tsv'), 'utf8') }
  }

  it('saves what is confirmed, takes off what the deploy has put right, and does nothing the second time', () => {
    const { build, say, run, open, ledger } = start()
    say('aaa111', 'mended', 'ចាស់', { theirs: 'ថ្មី "បង" \'x\' $HOME' })
    say('aaa111', 'one-more', 'ចាស់', { theirs: 'ថ្មី' })
    say('bbb222', 'same', 'ដដែល', { theirs: 'ផ្សេង' })
    say('bbb222', 'fine', 'ល្អ', { verdict: 'ok' })
    build('v2', { mended: 'កែហើយ', 'one-more': 'ថ្មី', same: 'ដដែល', fine: 'ល្អ' })
    const first = run(['--done'])
    expect(first.code, first.said).toBe(0)
    expect(first.said).toContain('checked.tsv: 2 new')
    expect(first.said).toMatch(/2 answer\(s\) dealt with\.\n1 phrase\(s\) stay on it[^\n]*\n2 off the list\n$/)
    expect(open()).toEqual(['same', 'fine'])
    // What somebody had suggested and the deck now says counts as confirmed by them.
    expect(ledger()).toMatch(/^fine\t[0-9a-f]{8}\tkbbb\t2027-01\none-more\t[0-9a-f]{8}\tkaaa\t2027-01$/m)
    const before = ledger()
    const second = run(['--done'])
    expect(second.said).toContain('checked.tsv: 0 new')
    expect(second.said).toMatch(/Nothing to take off the list\.\n1 phrase\(s\) stay[^\n]*\n$/)
    expect([ledger(), open()]).toEqual([before, ['same', 'fine']])
    expect(run([]).said).toContain('if ours stays as it is: --clear 3')
    expect(run(['--clear', '3']).said).toContain('1 off the list')
    expect(run([]).said).toContain('Nothing open.')
  })

  it('stops before anything while the phrases built here aren’t the live ones, or the server can’t be asked or saving fails', () => {
    const { build, say, run, open, ledger } = start()
    say('aaa111', 'mended', 'ចាស់', { theirs: 'ថ្មី' })
    build('v1', { mended: 'ចាស់' })
    build('v2', { mended: 'ថ្មី' }, false)
    const early = run(['--done'])
    expect(early.code).toBe(1)
    expect(early.said).toContain('Deploy them first')
    build('v2', { mended: 'ថ្មី' })
    // Who is a stranger, whether the decks are the same, the list, the answers to save: one question after the other fails.
    for (const broken of ['pragma_table_info', 'cksum', 'k.done_at FROM', 'IS NOT NULL AS done']) expect(run(['--done'], broken).code, broken).not.toBe(0)
    expect(run(['--save'], 'pragma_table_info').code).not.toBe(0) // or a stranger would pass for somebody we know
    expect([open(), ledger()]).toEqual([['mended'], '# Checked\n'])
    expect(run(['--done'], 'sqlite3 -bail')).toMatchObject({ code: 1, said: expect.stringContaining('run the same command again') })
    expect(open()).toEqual(['mended'])
    expect(run(['--done']).said).toContain('1 off the list')
  })
})
