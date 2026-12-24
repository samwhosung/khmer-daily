import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type StudyEvent } from '@shared/api'
import type { Deck, Note, Pattern } from '@shared/content'
import { withoutAdult } from '@web/lib/adult'
import { lines, readyComebacks } from '@web/lib/play/comebacks'
import { isReady, type PlayData } from '@web/lib/play/data'
import { metFrom, type Met } from '@web/lib/play/met'
import { frames, readyMix } from '@web/lib/play/mix'
import { packProgress, warmUpNotes } from '@web/lib/play/packs'
import { conversations, readyPart } from '@web/lib/play/part'
import { readyPictures, targets } from '@web/lib/play/pictures'
import { computeStates } from '@web/lib/scheduler'
import { deck as fixture, deckWithDialogue, dialogue, withLevels } from '../fixtures/deck'

const NOW = new Date(2026, 0, 20, 12).getTime()
let seq = 0
const event = (cardId: string, kind: StudyEvent['kind'] = 'review'): StudyEvent => ({
  id: `e${++seq}`,
  cardId,
  kind,
  at: NOW - 86_400_000 + seq,
  deviceId: 'd',
  ...(kind === 'review' && { rating: 3 as const }),
})
const met = (deck: Deck, events: StudyEvent[], settings = DEFAULT_SETTINGS): Met =>
  metFrom({ deck, settings, states: computeStates(deck, events, settings, NOW) })
/** He has met exactly these. */
const metAll = (deck: Deck, ids = deck.notes.map((n) => n.id)) => met(deck, ids.map((id) => event(`${id}:${deck.notes.find((n) => n.id === id)!.dir.includes('L') ? 'listen' : 'say'}`)))

const word = (km: string) => ({ km, r: km, g: km })
const phrases = (n: number, extra: (i: number) => Partial<Note> = () => ({})): Note[] =>
  Array.from({ length: n }, (_, i) => ({ ...fixture.notes[1], id: `n${i}`, pos: i, km: `w${i}`, ...extra(i) }))
const withNotes = (notes: Note[], more: Partial<Deck> = {}): Deck => ({ ...fixture, notes, ...more })

describe('what he has met', () => {
  it('is what he has answered, by listening or by saying it; words from the chips, or the word itself', () => {
    const m = met(deckWithDialogue, [event('hello:listen'), event('water:say'), event('dlg-water:listen')])
    expect([...m.notes]).toEqual(['hello', 'water', 'dlg-water'])
    expect(m.seen).toEqual(m.notes)
    // A conversation teaches no words of its own.
    expect([...m.words]).toEqual(['សុខ', 'សប្បាយ', 'ទឹក'])
  })

  it('a phrase only lined up, or skipped by his level, is not met', () => {
    const deck = withLevels(fixture, 5)
    const m = met(deck, [event('coffee:listen', 'prioritize'), event('softer:listen')], { ...DEFAULT_SETTINGS, levels: { km: 1 } })
    expect([...m.seen]).toEqual(['softer'])
    expect([...m.notes]).toEqual(['softer'])
    // But he says he knows it: Mix it up may build on it, and on its words.
    expect([...m.known].sort()).toEqual(['hello', 'massage-good', 'so-comfy', 'softer', 'thanks', 'water'])
    expect(m.words.has('អរគុណ')).toBe(true)
  })

  it('what his level left out of a topic he didn’t pick is not his', () => {
    const deck = withLevels({ ...fixture, notes: fixture.notes.map((n) => (n.id === 'so-comfy' ? { ...n, topic: 'massage' } : n)) }, 5, 7)
    const known = (topics: string[]) => met(deck, [], { ...DEFAULT_SETTINGS, levels: { km: 2 }, topics }).known.has('so-comfy')
    expect([known([]), known(['massage'])]).toEqual([false, true])
  })

  it('a phrase with a hidden card never comes up, but he still knows its words', () => {
    const m = met(fixture, [event('hello:listen'), event('hello:say', 'suspend'), event('thanks:listen')])
    expect([...m.notes]).toEqual(['thanks'])
    expect(m.seen.has('hello')).toBe(true)
    expect(m.words.has('សុខ')).toBe(true)
    // Shown again: back in the games.
    expect(met(fixture, [event('hello:listen'), event('hello:say', 'suspend'), event('hello:say', 'unsuspend')]).notes.has('hello')).toBe(true)
  })
})

describe('Comebacks', () => {
  const answer = (km: string) => ({ km, r: km, en: km, audio: `${km}.mp3` })
  const replies = (n: number, km: (i: number) => string) => withNotes(phrases(n, (i) => ({ reply: answer(km(i)), practice: { reply: i } })))

  it('needs ten lines with an answer of his', () => {
    const deck = replies(10, (i) => `a${i}`)
    expect(readyComebacks(deck, metAll(deck))).toBe(true)
    expect(readyComebacks(deck, metAll(deck, deck.notes.slice(1).map((n) => n.id)))).toBe(false)
  })

  it('leaves out answers that are the other person’s, have no card, or no sound', () => {
    const deck = withNotes([
      ...replies(1, () => 'a').notes,
      { ...fixture.notes[1], id: 'them', reply: { ...answer('b'), by: 'them' }, practice: { reply: 1 } },
      { ...fixture.notes[1], id: 'no-card', reply: answer('c') },
      { ...fixture.notes[1], id: 'silent', reply: { km: 'd', r: 'd', en: 'd' }, practice: { reply: 1 } },
    ])
    expect(lines(deck, metAll(deck)).map((n) => n.id)).toEqual(['n0'])
  })

  it('leaves out the lines of topics he didn’t pick, also ones he met before he picked', () => {
    const all = replies(12, (i) => `a${i}`)
    const deck = { ...all, notes: all.notes.map((n, i) => (i < 2 ? { ...n, topic: 'night' } : i < 4 ? { ...n, topic: 'school' } : n)) }
    const events = deck.notes.map((n) => event(`${n.id}:listen`))
    const dealt = (topics?: string[]) => lines(deck, met(deck, events, { ...DEFAULT_SETTINGS, topics })).map((n) => n.id)
    expect(dealt(['school'])).toEqual(deck.notes.slice(2).map((n) => n.id))
    expect(dealt([])).toEqual(deck.notes.slice(4).map((n) => n.id))
    expect(dealt()).toHaveLength(12)
  })

  it('needs enough different answers never to ask for the same one twice in a row', () => {
    const same = replies(12, (i) => (i < 8 ? 'same' : `a${i}`))
    expect(readyComebacks(same, metAll(same))).toBe(false)
    const half = replies(12, (i) => (i < 7 ? 'same' : `a${i}`))
    expect(readyComebacks(half, metAll(half))).toBe(true)
  })
})

describe('Pictures', () => {
  it('needs ten met phrases whose drawing is clear; no conversations', () => {
    const deck = withNotes([...phrases(11), dialogue])
    const clear = new Set(['n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', dialogue.id, 'not-in-the-deck'])
    expect(targets(deck, metAll(deck), clear)).toHaveLength(9)
    expect(readyPictures(deck, metAll(deck), clear)).toBe(false)
    expect(readyPictures(deck, metAll(deck), new Set([...clear, 'n9']))).toBe(true)
    // Still loading.
    expect(isReady.pictures({ deck, met: metAll(deck), clear: null })).toBe(false)
  })
})

describe('Mix it up', () => {
  /** A frame taught by phrase n<like>, one sentence per word. */
  const pattern = (like: number, words: string[]): Pattern => ({
    id: `p${like}`,
    en: '_',
    r: '_',
    like: `n${like}`,
    items: words.map((km) => ({ id: `mx-${like}-${km}`, km, r: km, en: km, slot: [0, 1], words: [word(km)], audio: '' })),
  })
  const deck = (patterns: Pattern[]) => withNotes(phrases(8), { patterns })

  it('counts a frame once he has met its phrase, a sentence once he has met all its words', () => {
    const d = deck([pattern(0, ['w1', 'w2', 'w3', 'w7', 'never']), pattern(6, ['w1', 'w2', 'w3'])])
    const m = metAll(d, ['n0', 'n1', 'n2', 'n3'])
    expect(frames(d, m).map((f) => [f.pattern.id, f.items.map((s) => s.km)])).toEqual([['p0', ['w1', 'w2', 'w3']]])
  })

  it('needs three frames with ten sentences between them, at most four from one', () => {
    const [three, four] = [['w1', 'w2', 'w3'], ['w1', 'w2', 'w3', 'w4']]
    const all = (patterns: Pattern[]) => readyMix(deck(patterns), metAll(deck(patterns)))
    expect(all([pattern(0, three), pattern(1, three), pattern(2, three)])).toBe(false)
    expect(all([pattern(0, three), pattern(1, four), pattern(2, three)])).toBe(true)
    expect(all([pattern(0, [...four, 'w5', 'w6', 'w7']), pattern(1, four)])).toBe(false)
    expect(readyMix(fixture, metAll(fixture))).toBe(false) // a deck without frames
  })
})

describe('Your part', () => {
  it('is there from the first conversation he has met that has a role for him', () => {
    const lines = dialogue.lines!.map((l) => ({ ...l, you: l.who === 'you' }))
    const yours: Note = { ...dialogue, lines, practice: { turn: 11 } }
    const listenOnly: Note = { ...dialogue, id: 'dlg-listen', lines }
    const deck = withNotes([...fixture.notes, yours, listenOnly])
    expect(readyPart(deck, metAll(deck, ['hello', 'dlg-listen']))).toBe(false)
    expect(conversations(deck, metAll(deck)).map((n) => n.id)).toEqual(['dlg-water'])
    expect(readyPart(deck, metAll(deck))).toBe(true)
  })
})

describe('Heading out', () => {
  const pack = { id: 'out', emoji: '', title: '', blurb: '', cover: 'n0', notes: ['n3', 'gone', 'n1', 'n2'] }
  const deck = withNotes(phrases(5), { packs: [pack] })

  it('keeps the set’s order; a hidden phrase counts as met but isn’t warmed up', () => {
    const m = met(deck, [event('n1:listen'), event('n3:listen'), event('n2:listen'), event('n2:say', 'suspend')])
    expect(packProgress(deck, pack, m)).toEqual({ met: 3, total: 3 })
    expect(warmUpNotes(deck, pack, m).map((n) => n.id)).toEqual(['n3', 'n1'])
    expect(isReady.packs({ deck, met: m, clear: null })).toBe(true)
    expect(isReady.packs({ deck: fixture, met: m, clear: null })).toBe(false)
  })
})

describe('the real decks', () => {
  const read = (file: string): Deck | null => {
    try {
      return JSON.parse(readFileSync(new URL(`../../../content/${file}`, import.meta.url), 'utf8')) as Deck
    } catch {
      return null // not built here
    }
  }
  const ready = (deck: Deck, first: number) => {
    const notes = [...deck.notes].sort((a, b) => a.pos - b.pos).slice(0, first)
    const d: PlayData = { deck, met: metAll(deck, notes.map((n) => n.id)), clear: new Set() }
    return (['packs', 'mix', 'comebacks', 'part'] as const).filter((g) => isReady[g](d))
  }
  const [km, en] = [read('deck.json'), read('deck-en.json')]

  it.runIf(km?.patterns)('Khmer Daily: Comebacks in the first week, everything but Pictures within a month, adult phrases or not', () => {
    for (const deck of [km!, withoutAdult(km!)]) {
      expect(ready(deck, 105)).toContain('comebacks')
      expect(ready(deck, 450)).toEqual(['packs', 'mix', 'comebacks', 'part'])
    }
  })

  it.runIf(en)('English Daily: Comebacks, Your part, and what else its deck has content for', () => {
    const has = { packs: !!en!.packs?.length, mix: (en!.patterns?.length ?? 0) >= 3, comebacks: true, part: true }
    expect(ready(en!, en!.notes.length)).toEqual((Object.keys(has) as (keyof typeof has)[]).filter((g) => has[g]))
  })
})
