import { describe, expect, it } from 'vitest'
import type { Deck, Note } from '@shared/content'
import { batchProgress, buildRecordQueue, isQuestion, itemsOf, nextTodo, normKey, resumePoint, type StatusMap } from '@web/lib/recordQueue'

const note = (n: Partial<Note> & Pick<Note, 'id' | 'pos' | 'km' | 'en'>): Note => ({
  theme: 'basics',
  band: 1,
  dir: 'LS',
  r: n.id,
  ctx: '',
  spk: 'f',
  words: [],
  audio: 'a.mp3',
  audioSlow: 'a-slow.mp3',
  ...n,
})
const w = (km: string, g = km) => ({ km, r: `r-${km}`, g })
const pw = (km: string, g: string) => ({ km, r: `r-${km}`, g, audio: 'x.mp3', audioM: 'y.mp3' })

const deck: Deck = {
  version: 't',
  generatedAt: '',
  sayDelay: 2,
  themes: [],
  lexicon: Object.fromEntries(
    ['តា', 'ថា', 'ទឹក', 'ញ៉ាំ', 'បាយ', 'នៅ', 'ហើយ', 'ស្រួល', 'ណាស់', 'ឆ្ងាញ់', 'ខ្លាំង'].map((km) => [km, { ...w(km, `g-${km}`), r: `r-${km}` }]),
  ),
  sounds: [
    {
      id: 'puff',
      title: '',
      short: '',
      hard: [],
      steps: [],
      trick: [],
      check: [],
      examples: ['ទឹក', 'តា'],
      pairs: [{ id: 'snd-puff-1', a: pw('តា', 'grandpa'), b: pw('ថា', 'that') }],
    },
  ],
  notes: [
    // Out of order on purpose: study order is `pos`.
    note({ id: 'yum', pos: 2, km: 'ឆ្ងាញ់', en: 'Delicious', words: [] }),
    note({
      id: 'eaten-yet',
      pos: 0,
      km: 'ញ៉ាំបាយនៅ?',
      en: 'Have you eaten yet?',
      ctx: '👋 anyone',
      words: [w('ញ៉ាំ'), w('បាយ'), w('នៅ')],
      reply: { km: 'ញ៉ាំ ហើយ', r: 'nyam haey', en: 'I have', words: [w('ញ៉ាំ'), w('ហើយ')] },
    }),
    // Same text as the reply above, spaced differently: one recording.
    note({ id: 'ate', pos: 1, km: 'ញ៉ាំហើយ', en: 'I’ve eaten', words: [w('ញ៉ាំ'), w('ហើយ')] }),
    note({
      id: 'dlg-x',
      pos: 3,
      dir: 'L',
      theme: 'talk',
      km: '…',
      en: 'At the stall',
      lines: [
        { who: 'vendor', spk: 'f', km: 'ញ៉ាំបាយនៅ?', r: '', en: 'Eaten?', audio: '', audioSlow: '' },
        { who: 'you', spk: 'm', km: 'ស្រួល ណាស់', r: '', en: 'Very nice', audio: '', audioSlow: '' },
      ],
    }),
    note({ id: 'water', pos: 4, km: 'ទឹក', en: 'Water' }),
  ],
}

const q = buildRecordQueue(deck)
const kms = (batch: string) => q.filter((i) => i.batch === batch).map((i) => i.km)

describe('normKey', () => {
  it('drops every kind of space, keeps punctuation', () => {
    expect(normKey('ញ៉ាំ ហើយ')).toBe('ញ៉ាំហើយ')
    expect(normKey(' ញ៉ាំ​ហើយ\n')).toBe('ញ៉ាំហើយ')
    expect(normKey('ញ៉ាំបាយនៅ?')).not.toBe(normKey('ញ៉ាំបាយនៅ'))
  })
})

describe('buildRecordQueue', () => {
  it('orders the batches sounds, phrases, talk, words', () => {
    const order = [...new Set(q.map((i) => i.batch))]
    expect(order).toEqual(['sounds', 'phrases', 'talk', 'words'])
  })

  it('sounds: pair words first (each knows its partner), then examples not already there', () => {
    expect(kms('sounds')).toEqual(['តា', 'ថា', 'ទឹក'])
    expect(q[0]).toMatchObject({ km: 'តា', meaning: 'grandpa', pairWith: 'ថា' })
    expect(q[1].pairWith).toBe('តា')
    expect(q[2]).toMatchObject({ km: 'ទឹក', meaning: 'g-ទឹក' })
  })

  it('phrases: study order, each reply right after its phrase, a text only once across batches', () => {
    // ញ៉ាំហើយ is the reply (spaced) and the 'ate' note: once. ទឹក was already recorded as a sound.
    expect(kms('phrases')).toEqual(['ញ៉ាំបាយនៅ?', 'ញ៉ាំ ហើយ', 'ឆ្ងាញ់'])
    const reply = q.find((i) => i.km === 'ញ៉ាំ ហើយ')!
    expect(reply).toMatchObject({ meaning: 'I have', answers: 'ញ៉ាំបាយនៅ?', key: 'ញ៉ាំហើយ' })
    expect(q.find((i) => i.km === 'ញ៉ាំបាយនៅ?')!.cue).toBe('👋 anyone')
    expect(new Set(q.map((i) => i.key)).size).toBe(q.length)
  })

  it('talk: dialogue lines not yet seen, with the title and speaker as the cue', () => {
    expect(kms('talk')).toEqual(['ស្រួល ណាស់'])
    expect(q.find((i) => i.batch === 'talk')).toMatchObject({ meaning: 'Very nice', cue: 'At the stall · you' })
  })

  it('words: the rest of the lexicon, first-used first, then the others', () => {
    // First use: ញ៉ាំ បាយ នៅ (eaten-yet), ហើយ (its reply). ឆ្ងាញ់ and ទឹក are phrases/sounds already.
    expect(kms('words')).toEqual(['ញ៉ាំ', 'បាយ', 'នៅ', 'ហើយ', 'ស្រួល', 'ណាស់', 'ខ្លាំង'])
    expect(q.find((i) => i.km === 'បាយ')).toMatchObject({ meaning: 'g-បាយ', r: 'r-បាយ' })
  })

  it('flags questions', () => {
    expect(q.find((i) => i.km === 'ញ៉ាំបាយនៅ?')!.question).toBe(true)
    expect(q.find((i) => i.km === 'ឆ្ងាញ់')!.question).toBe(false)
    expect(isQuestion('អី? ')).toBe(true)
  })

  it('per voice: only what the app plays in that voice (his replies and lines are male)', () => {
    const f = buildRecordQueue(deck, 'f')
    const fk = (batch: string) => f.filter((i) => i.batch === batch).map((i) => i.km)
    // The male reply is left out; the same text as the 'ate' note (female listen voice) still comes.
    expect(fk('phrases')).toEqual(['ញ៉ាំបាយនៅ?', 'ញ៉ាំហើយ', 'ឆ្ងាញ់'])
    expect(f.find((i) => i.km === 'ញ៉ាំហើយ')!.answers).toBeUndefined()
    expect(fk('talk')).toEqual([]) // "you" is always the male voice
    // A word skipped as his line still comes as a word (words are played in both voices).
    expect(fk('words')).toContain('ស្រួល')
    expect(buildRecordQueue(deck, 'm').map((i) => i.km)).toEqual(q.map((i) => i.km))
  })

  it('per voice: his own line has one voice for both sides, so a woman isn’t asked for it', () => {
    const d: Deck = {
      ...deck,
      notes: [
        note({ id: 'his', pos: 0, km: 'ញ៉ាំ', en: '', spk: 'm', audio: 'm.mp3', sayAudio: 'm.mp3' }),
        // He says it too, but he hears a woman say it: both voices.
        note({ id: 'both', pos: 1, km: 'បាយ', en: '', spk: 'm', audio: 'f.mp3', sayAudio: 'm.mp3' }),
        note({ id: 'say', pos: 2, km: 'ហើយ', en: '', spk: 'm', dir: 'S' }),
        note({ id: 'hers', pos: 3, km: 'នៅ', en: '', spk: 'f', dir: 'L' }),
      ],
    }
    const phrases = (v: 'f' | 'm') => itemsOf(buildRecordQueue(d, v), 'phrases').map((i) => i.km)
    expect(phrases('f')).toEqual(['បាយ', 'នៅ'])
    expect(phrases('m')).toEqual(['ញ៉ាំ', 'បាយ', 'ហើយ'])
  })

  it('adult phrases and the words only they use: last, on their own, and only when asked for', () => {
    const d: Deck = {
      ...deck,
      lexicon: { ...deck.lexicon, ថើប: { km: 'ថើប', r: 'taeub', g: 'kiss' } },
      notes: [...deck.notes, note({ id: 'yes', pos: 9, km: 'ខ្លាំង ណាស់', en: '', words: [w('ខ្លាំង')] }), note({ id: 'kiss', pos: -1, km: 'ថើប ខ្លាំង', en: 'Kiss hard', adult: true, words: [w('ថើប'), w('ខ្លាំង')], reply: { km: 'នៅ ណាស់', r: '', en: '', words: [] } })],
    }
    const normal = buildRecordQueue(d)
    expect(normal.some((i) => i.batch === 'adult' || i.km.includes('ថើប'))).toBe(false)
    const all = buildRecordQueue(d, undefined, true)
    expect(all.slice(0, normal.length)).toEqual(normal)
    expect(all.slice(normal.length).map((i) => [i.batch, i.km])).toEqual([['adult', 'ថើប ខ្លាំង'], ['adult', 'នៅ ណាស់'], ['adult', 'ថើប']])
  })

  it('works without sounds', () => {
    const plain = buildRecordQueue({ ...deck, sounds: undefined })
    expect(plain[0]).toMatchObject({ batch: 'phrases', km: 'ញ៉ាំបាយនៅ?' })
    expect(plain.some((i) => i.batch === 'sounds')).toBe(false)
  })
})

describe('progress and resuming', () => {
  it('resumes at the first item without a status, in batch order', () => {
    expect(resumePoint(q, {})).toEqual({ batch: 'sounds', index: 0 })
    const map: StatusMap = { [normKey('តា')]: { status: 'ok' }, [normKey('ថា')]: { status: 'skipped' } }
    expect(resumePoint(q, map)).toEqual({ batch: 'sounds', index: 2 })
    map[normKey('ទឹក')] = { status: 'ok' }
    expect(resumePoint(q, map)).toEqual({ batch: 'phrases', index: 0 })
  })

  it('a rejected or failed clip is to do again', () => {
    const map: StatusMap = { [normKey('តា')]: { status: 'rejected' }, [normKey('ថា')]: { status: 'ok' } }
    expect(resumePoint(q, map, 'sounds')).toEqual({ batch: 'sounds', index: 0 })
    expect(resumePoint(q, { [normKey('តា')]: { status: 'error' } }, 'sounds')!.index).toBe(0)
  })

  it('is null when all is done', () => {
    const all: StatusMap = Object.fromEntries(q.map((i) => [i.key, { status: 'ok' as const }]))
    expect(resumePoint(q, all)).toBeNull()
    expect(resumePoint(q, all, 'talk')).toBeNull()
  })

  it('counts per batch', () => {
    const p = batchProgress(q, { [normKey('តា')]: { status: 'ok' }, [normKey('ថា')]: { status: 'skipped' }, [normKey('ទឹក')]: { status: 'rejected' } })
    expect(p.sounds).toEqual({ total: 3, ok: 1, skipped: 1, done: 2 })
    expect(p.words.total).toBe(7)
  })

  it('next to do: forward first, then from the start, then null', () => {
    const list = itemsOf(q, 'words')
    const done = (...i: number[]): StatusMap => Object.fromEntries(i.map((n) => [list[n].key, { status: 'ok' as const }]))
    expect(nextTodo(list, done(0), 0)).toBe(1)
    expect(nextTodo(list, done(0, 1, 2), 1)).toBe(3)
    // Went back to redo item 1; 0 is still to do, everything after is done.
    expect(nextTodo(list, done(1, 2, 3, 4, 5, 6), 1)).toBe(0)
    expect(nextTodo(list, done(0, 1, 2, 3, 4, 5, 6), 6)).toBeNull()
  })
})
