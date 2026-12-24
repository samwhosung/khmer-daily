import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { ArtFile, Deck, Note, Pattern } from '@shared/content'
import { dealComebacks, lines } from '@web/lib/play/comebacks'
import type { Met } from '@web/lib/play/met'
import { dealMix, slotWords } from '@web/lib/play/mix'
import { bothRight, dealPictures, likeness } from '@web/lib/play/pictures'
import { ROUND, seeded } from '@web/lib/play/round'
import { deck as fixture, dialogue } from '../fixtures/deck'

const SEEDS = Array.from({ length: 40 }, (_, i) => i)
const deckOf = (notes: Note[], more: Partial<Deck> = {}): Deck => ({ ...fixture, notes, ...more })
const chip = (km: string) => ({ km, r: km, g: km })
const wordsIn = (notes: Note[]) => notes.flatMap((n) => (n.words.length ? n.words.map((w) => w.km) : [n.km]))
/** He has met these and hidden those. */
const metOf = (notes: Note[], hidden: string[] = []): Met => {
  const ids = notes.map((n) => n.id)
  return { seen: new Set(ids), known: new Set(ids), notes: new Set(ids.filter((id) => !hidden.includes(id))), hidden: new Set(hidden), words: new Set(wordsIn(notes)) }
}
const phrase = (id: string, more: Partial<Note> = {}): Note => ({ ...fixture.notes[1], id, km: id, en: id, words: [chip(id), chip('te')], ...more })
const many = (n: number, prefix: string, more: (i: number) => Partial<Note> = () => ({})) => Array.from({ length: n }, (_, i) => phrase(`${prefix}${i}`, { pos: i, ...more(i) }))
const ids = (xs: { id: string }[]) => xs.map((x) => x.id)

describe('a round of Comebacks', () => {
  const line = (theme: string, answer: (i: number) => string) => (i: number) => ({
    theme,
    reply: { km: answer(i), r: answer(i), en: answer(i), audio: `${answer(i)}.mp3` },
    practice: { reply: i },
  })
  const answers = (round: { reply: { km: string } }[]) => round.map((l) => l.reply.km)
  const repeats = (xs: string[]) => xs.filter((x, i) => x === xs[i - 1]).length

  it('is ten different lines, mostly playful ones, the same for the same seed', () => {
    const notes = [...many(20, 'love', line('love', (i) => `a${i}`)), ...many(20, 'market', line('market', (i) => `b${i}`))]
    const deal = (seed: number) => dealComebacks(deckOf(notes), metOf(notes), [], seeded(seed))
    for (const seed of SEEDS) {
      expect(new Set(ids(deal(seed))).size).toBe(ROUND)
      expect(deal(seed).filter((l) => l.theme === 'love')).toHaveLength(8)
    }
    expect(deal(3)).toEqual(deal(3))
    expect(ids(deal(3))).not.toEqual(ids(deal(4)))
  })

  it('never has the same answer twice in a row, even when half of them are the same', () => {
    const notes = many(12, 'n', line('love', (i) => (i < 7 ? 'same' : `a${i}`)))
    for (const seed of SEEDS) {
      const round = answers(dealComebacks(deckOf(notes), metOf(notes), [], seeded(seed)))
      expect(round).toHaveLength(ROUND)
      expect(repeats(round)).toBe(0)
    }
  })

  it('has an answer at most twice while there are others', () => {
    const notes = many(30, 'n', line('love', (i) => (i < 20 ? 'same' : `a${i}`)))
    for (const seed of SEEDS) expect(answers(dealComebacks(deckOf(notes), metOf(notes), [], seeded(seed))).filter((a) => a === 'same').length).toBeLessThanOrEqual(2)
  })

  it('takes others he hasn’t had before playful ones he has', () => {
    const notes = [...many(10, 'love', line('love', (i) => `a${i}`)), ...many(10, 'market', line('market', (i) => `b${i}`))]
    const used = ids(notes.slice(0, 8))
    const round = ids(dealComebacks(deckOf(notes), metOf(notes), used, seeded(1)))
    expect(round.filter((id) => used.includes(id))).toEqual([])
  })
})

describe('a round of Pictures', () => {
  /** Every phrase has a drawing of its own shapes, unless said otherwise. */
  const drawing = (id: string) => `<g transform="scale(1)"><path d="${id}"/><circle cx="1"/></g>`
  const deal = (notes: Note[], { met = metOf(notes), svg = drawing as (id: string) => string | undefined, clear = ids(notes), used = [] as string[], seed = 1 } = {}) =>
    dealPictures({ deck: deckOf(notes), met, clear: new Set(clear), svg }, used, seeded(seed))
  const wrongFor = (id: string, ...args: Parameters<typeof deal>) => {
    const q = deal(...args).find((x) => x.note.id === id)!
    return ids(q.options).filter((x) => x !== id)
  }

  it('is ten phrases, each with four different drawings, the right one anywhere', () => {
    const places = new Set<number>()
    for (const seed of SEEDS) {
      const round = deal(many(30, 'n'), { seed })
      expect(new Set(round.map((q) => q.note.id)).size).toBe(ROUND)
      for (const q of round) {
        expect(new Set(ids(q.options)).size).toBe(4)
        places.add(q.options.indexOf(q.note))
      }
    }
    expect(places).toEqual(new Set([0, 1, 2, 3]))
  })

  it('wrong ones share a word, then the theme; met ones first', () => {
    const cat = phrase('cat', { theme: 'home', words: [chip('cat'), chip('te')] })
    const close = many(2, 'cat', (i) => ({ theme: 'food', words: [chip('cat'), chip(`x${i}`)] }))
    const home = many(3, 'home', () => ({ theme: 'home' }))
    // "te" is everywhere, so sharing it says nothing.
    const notes = [cat, ...close, ...home, ...many(60, 'other', () => ({ theme: 'bar' }))]
    const met = metOf(notes.filter((n) => n.id !== 'home0' && n.id !== 'home1'))
    const used = ids(notes).filter((id) => id !== 'cat')
    for (const seed of SEEDS) expect(new Set(wrongFor('cat', notes, { met, used, seed }))).toEqual(new Set(['cat0', 'cat1', 'home2']))
  })

  it('never one that’s right too, that he hid, that isn’t clear, or that looks the same', () => {
    const cat = phrase('cat', { theme: 'home', en: 'Back (of the body)', same: ['equal'], also: ['fits'] })
    const home = (id: string, more: Partial<Note> = {}) => phrase(id, { theme: 'home', ...more })
    const bad = [
      home('equal'),
      home('fits'),
      home('says-same', { same: ['cat'] }),
      home('also-cat', { also: ['cat'] }),
      home('same-english', { en: 'back' }),
      home('same-khmer', { km: 'cat' }),
      home('hidden'),
      home('unclear'),
      home('undrawn'),
      home('lookalike'),
      { ...dialogue, theme: 'home' },
    ]
    const notes = [cat, ...bad, ...many(12, 'ok', () => ({ theme: 'bar' }))]
    const used = ids(notes).filter((id) => id !== 'cat')
    const svg = (id: string) => (id === 'undrawn' ? undefined : drawing(id === 'lookalike' ? 'cat' : id))
    const clear = ids(notes).filter((id) => id !== 'unclear')
    for (const seed of SEEDS) for (const id of wrongFor('cat', notes, { met: metOf(notes, ['hidden']), svg, clear, used, seed })) expect(id).toMatch(/^ok/)
  })

  it('a line that differs only in who it’s said to or a light word fits both drawings', () => {
    const said = (r: string, words: string) => phrase(r, { words: words.split(' ').map(chip) })
    const eaten = said('nyam bai nov?', 'ញ៉ាំ បាយ នៅ')
    expect(bothRight(eaten, said('oun nyam bai nov?', 'អូន ញ៉ាំ បាយ នៅ'))).toBe(true)
    expect(bothRight(said('maong pon-maan?', 'ម៉ោង ប៉ុន្មាន'), said('maong pon-maan haey?', 'ម៉ោង ប៉ុន្មាន ហើយ'))).toBe(true)
    expect(bothRight(said('tnguon nah!', 'ធ្ងន់ ណាស់'), said('tnguon nah bong!', 'ធ្ងន់ ណាស់ បង'))).toBe(true)
    // "Not" does change it, and so does which of the two words it is when there's nothing else.
    expect(bothRight(eaten, said('ot nyam bai nov?', 'អត់ ញ៉ាំ បាយ នៅ'))).toBe(false)
    expect(bothRight(said('bong', 'បង'), said('oun', 'អូន'))).toBe(false)
    // English Daily: the same with a "please".
    expect(bothRight(said('Yes', 'yes'), said('Yes, please', 'yes please'))).toBe(true)
    expect(bothRight(said('Yes', 'yes'), said('No, honey', 'no honey'))).toBe(false)
    // Thanks, too, but not when it's all that's said.
    expect(bothRight(said('No', 'no'), said('No, thanks', 'no thanks'))).toBe(true)
    expect(bothRight(said('ot te', 'អត់ ទេ'), said('ot te aw-kun', 'អត់ ទេ អរគុណ'))).toBe(true)
    expect(bothRight(said('aw-kun', 'អរគុណ'), said('aw-kun bong', 'អរគុណ បង'))).toBe(true)
    expect(bothRight(said('aw-kun', 'អរគុណ'), said('ot te aw-kun', 'អត់ ទេ អរគុណ'))).toBe(false)
  })

  it('two drawings are alike by their shapes, wherever those stand; a number by its digits', () => {
    expect(likeness('<g transform="scale(1)"><path d="a"/><path d="b"/></g>', '<path d="a"/><g transform="scale(2)"><path d="b"/></g>')).toBe(1)
    expect(likeness('<path d="a"/>', '<path d="a"/><path d="b"/><path d="c"/><path d="d"/>')).toBe(0.25)
    expect(likeness('<text x="0">5</text>', '<text x="0">7</text>')).toBe(0)
  })
})

describe('a round of Mix it up', () => {
  const pattern = (id: string, n: number): Pattern => ({
    id,
    en: '_',
    r: '_',
    like: 'w0',
    items: Array.from({ length: n }, (_, i) => ({ id: `mx-${id}-${i}`, km: `w${i}`, r: `w${i}`, en: `w${i}`, slot: [0, 1], words: [chip(`w${i}`)], audio: '' })),
  })
  const notes = many(12, 'w', () => ({ words: [] }))
  const deal = (patterns: Pattern[], used: string[] = [], seed = 1) => dealMix(deckOf(notes, { patterns }), metOf(notes), used, seeded(seed))

  it('is ten sentences: three or four in a row from each of three frames', () => {
    for (const seed of SEEDS) {
      const round = deal([pattern('a', 3), pattern('b', 3), pattern('c', 9), pattern('d', 3)], [], seed)
      expect(round).toHaveLength(ROUND)
      expect(new Set(round.map((x) => x.sentence.id)).size).toBe(ROUND)
      const starts = round.filter((x) => x.nth === 0).map((x) => x.pattern.id)
      expect(new Set(starts).size).toBe(3)
      round.forEach((x, i) => x.nth && expect([x.pattern.id, x.nth]).toEqual([round[i - 1].pattern.id, round[i - 1].nth + 1]))
    }
  })

  it('the frames of his topics come first, other topics’ last, unless he has just had them', () => {
    const patterns = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ ...pattern(id, 9), like: `w${'abcdef'.indexOf(id)}` }))
    const topic: Record<string, string> = { w4: 'love', w5: 'night' }
    const d = deckOf(notes.map((n) => ({ ...n, topic: topic[n.id] })), { patterns })
    const first = (used: string[], seed: number) => new Set(dealMix(d, { ...metOf(notes), topics: ['love'] }, used, seeded(seed)).map((x) => x.pattern.id))
    for (const seed of SEEDS) {
      expect(first([], seed).has('e')).toBe(true)
      expect(first([], seed).has('f')).toBe(false)
      expect(first(['mx-e-1'], seed).has('e')).toBe(false)
    }
  })

  it('brings other frames next time, and other sentences when the frame comes back', () => {
    const six = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => pattern(id, 12))
    const first = deal(six)
    const used = first.map((x) => x.sentence.id)
    const second = deal(six, used, 2)
    const frames = (round: typeof first) => new Set(round.map((x) => x.pattern.id))
    expect([...frames(second)].filter((id) => frames(first).has(id))).toEqual([])
    const third = deal(six, [...used, ...second.map((x) => x.sentence.id)], 3)
    expect(frames(third)).toEqual(frames(first))
    expect(third.filter((x) => used.includes(x.sentence.id))).toEqual([])
  })

  it('knows which words of the romanization fill the slot', () => {
    const words = ['knyom', 'ot te', 'jong', 'tov psaa', 'na'].map(chip)
    expect(slotWords({ ...pattern('a', 1).items[0], words, slot: [3, 1] })).toEqual([4, 2])
  })
})

describe('rounds from the real deck', () => {
  const read = <T>(file: string): T | null => {
    try {
      return JSON.parse(readFileSync(new URL(`../../../content/${file}`, import.meta.url), 'utf8')) as T
    } catch {
      return null // not built here
    }
  }
  const [km, en, art] = [read<Deck>('deck.json'), read<Deck>('deck-en.json'), read<ArtFile>('art.json')]
  /** About a month in. */
  const early = (d: Deck) => [...d.notes].sort((a, b) => a.pos - b.pos).slice(0, 450)

  it.runIf(km?.patterns)('Mix it up: every sentence’s romanization is its words, and the slot is what the frame leaves open', () => {
    for (const p of km!.patterns!)
      for (const s of p.items) {
        const [from, n] = slotWords(s)
        const bare = (r: string) => r.replace(/[?!.,]/g, '')
        const rs = s.r.split(' ')
        expect(bare(p.r).replace('_', bare(rs.slice(from, from + n).join(' ')))).toBe(bare(s.r))
      }
    const notes = early(km!)
    for (const seed of SEEDS) expect(dealMix(km!, metOf(notes), [], seeded(seed))).toHaveLength(ROUND)
  })

  it.runIf(km && en)('Comebacks: a full round in both courses', () => {
    for (const d of [km!, en!])
      for (const seed of SEEDS) {
        const round = dealComebacks(d, metOf(early(d)), [], seeded(seed))
        expect(round).toHaveLength(ROUND)
        expect(round.filter((l, i) => l.reply.km === round[i - 1]?.reply.km)).toEqual([])
      }
    expect(lines(km!, metOf(km!.notes)).length).toBeGreaterThan(300)
  })

  it.runIf(km)('Pictures: the words that only color a line are spelled as in the deck', () => {
    const byId = (id: string) => km!.notes.find((n) => n.id === id)!
    for (const [a, b] of [
      ['eaten-yet', 'babe-eaten-yet'],
      ['what-time', 'what-time-now'],
      ['so-heavy-to-carry', 'youre-so-heavy'],
    ])
      if (byId(a) && byId(b)) expect(bothRight(byId(a), byId(b))).toBe(true)
  })

  it.runIf(km && art && art.clear.length > 200)('Pictures: ten questions with four drawings', () => {
    const svg = (id: string) => art!.svg[id]
    for (const seed of SEEDS) {
      const round = dealPictures({ deck: km!, met: metOf(early(km!)), clear: new Set(art!.clear), svg }, [], seeded(seed))
      expect(round.map((q) => q.options.length)).toEqual(Array(ROUND).fill(4))
    }
  }, 30_000) // the whole deck for every seed: a few seconds, more on a busy machine
})
