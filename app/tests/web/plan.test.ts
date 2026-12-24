import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { cardId, deckCards, isDialogue, levelSkips, levelStart, type Deck, type DialogueLine, type Note, type WordChip } from '@shared/content'
import { planDeck } from '@web/lib/plan'
import { withoutAdult } from '@web/lib/adult'
import { deck as tiny } from './fixtures/deck'

const chips = (words: string): WordChip[] => words.split(' ').map((km) => ({ km, r: km, g: km }))
const phrase = (id: string, pos: number, more: Partial<Note> = {}): Note => ({
  id, pos, theme: 'basics', band: 1, dir: 'LS', km: `${id} x`, r: id, en: id, ctx: '👋 anyone', spk: 'f', words: chips(`${id} x`), audio: `${id}.mp3`, audioSlow: `${id}-s.mp3`, ...more,
})
const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** 60 phrases for everyone, 20 of school and 20 of night life in between, one conversation of each kind. */
const talk = (id: string, pos: number, words: string, more: Partial<Note> = {}): Note => {
  const line: DialogueLine = { who: 'you', spk: 'm', you: true, km: words, r: words, en: words, audio: 'a.mp3', audioSlow: 'b.mp3', words: chips(words) }
  return phrase(id, pos, { dir: 'L', theme: 'talk', words: [], lines: [line, line], ...more })
}
const deck: Deck = {
  ...tiny,
  sayDelay: 5,
  topics: [
    { id: 'school', emoji: '🏫', title: 'School', blurb: '', first: ['s9'] },
    { id: 'night', emoji: '🍻', title: 'Night life', blurb: '' },
  ],
  levels: [{ level: 1, pos: 30 }, { level: 2, pos: 60 }],
  notes: [
    ...range(60).map((i) => phrase(`e${i}`, Math.floor(i * 1.7))),
    ...range(20).map((i) => phrase(`s${i}`, i * 5 + 0.3, { topic: 'school', ...(i === 3 && { after: 'e40' }) })),
    ...range(20).map((i) => phrase(`n${i}`, i * 5 + 0.6, { topic: 'night' })),
    talk('dlg-all', 50.1, 'e1 e2 e3 e20'),
    talk('dlg-school', 60.1, 's0 s1 s4 e2', { topic: 'school' }),
    talk('dlg-night', 10.1, 'n0 n1 e2', { topic: 'night' }),
  ]
    .sort((a, b) => a.pos - b.pos)
    .map((n, pos) => ({ ...n, pos, band: pos < 30 ? 1 : pos < 60 ? 2 : 3 })),
}
const ids = (d: Deck) => [...d.notes].sort((a, b) => a.pos - b.pos).map((n) => n.id)
const at = (d: Deck, id: string) => ids(d).indexOf(id)

describe('planDeck', () => {
  it('leaves the deck alone for someone who was never asked, and one without topics', () => {
    expect(planDeck(deck, undefined)).toBe(deck)
    expect(planDeck(tiny, ['school'])).toBe(tiny)
  })

  it('never asked, but he picks a level: the order of someone without a topic, or it would be conversations in a row', () => {
    expect(ids(planDeck(deck, undefined, 2))).toEqual(ids(planDeck(deck, [], 2)))
    expect(planDeck(deck, undefined, 2)).not.toBe(deck)
  })

  it('gives the same object for the same topics, in any order', () => {
    expect(planDeck(deck, ['school', 'night'])).toBe(planDeck(deck, ['night', 'school']))
    expect(planDeck(deck, ['school', 'gone'])).toBe(planDeck(deck, ['school']))
    expect(planDeck(deck, [])).not.toBe(planDeck(deck, ['school']))
  })

  it('keeps every phrase, each in one place', () => {
    for (const topics of [[], ['school'], ['school', 'night']]) {
      const out = planDeck(deck, topics)
      expect(out.notes.map((n) => n.pos)).toEqual(range(deck.notes.length))
      expect(new Set(ids(out))).toEqual(new Set(ids(deck)))
    }
  })

  it('no topic: everyone’s phrases in the deck’s order, then the rest', () => {
    const out = ids(planDeck(deck, [])).filter((id) => !id.startsWith('dlg-'))
    expect(out.slice(0, 60)).toEqual(range(60).map((i) => `e${i}`))
    expect(out.slice(60).every((id) => /^[sn]/.test(id))).toBe(true)
  })

  it('a topic: after the first four, every other phrase is from it, its own first ones first, in both apps', () => {
    for (const course of ['km', 'en'] as const) {
      const out = ids(planDeck({ ...deck, course }, ['school'])).filter((id) => !id.startsWith('dlg-'))
      expect(out.slice(0, 10).map((id) => id[0]).join('')).toBe('eeeeeseses')
      expect(out.slice(0, 12).filter((id) => id.startsWith('s'))).toEqual(['s9', 's0', 's1', 's2'])
      expect(out.slice(-20).every((id) => id.startsWith('n'))).toBe(true)
    }
  })

  it('what he has met takes nobody’s turn: a topic picked late, or learned ahead, still comes every other time', () => {
    const next = (topics: string[], met: string[]) => {
      const seen = new Set(met)
      return ids(planDeck(deck, topics, 0, seen)).filter((id) => !id.startsWith('dlg-') && !seen.has(id)).slice(0, 8).map((id) => id[0]).join('')
    }
    const basics = range(30).map((i) => `e${i}`)
    expect(next(['school'], basics)).toBe('sesesese') // the last one was everyone's
    expect(next(['school'], [...range(4).map((i) => `e${i}`), ...range(12).map((i) => `s${i}`)])).toBe('eseseses')
    // Two topics, one of them half learned: they still take turns.
    expect(next(['school', 'night'], [...range(8).map((i) => `s${i}`), ...basics])).toBe('nesenese')
  })

  it('from one day to the next the order stays as it was', () => {
    const first = ids(planDeck(deck, ['school']))
    for (let n = 1; n < 40; n++) {
      const met = new Set(first.slice(0, n))
      expect(ids(planDeck(deck, ['school'], 0, met)).filter((id) => !met.has(id) && !id.startsWith('dlg-')), `${n} met`).toEqual(first.slice(n).filter((id) => !id.startsWith('dlg-')))
    }
  })

  it('new conversations among phrases he has long met: never one after the other', () => {
    const more = range(6).map((i) => talk(`dlg-x${i}`, 90 + i, 'e1 e2'))
    const met = new Set(range(30).map((i) => `e${i}`))
    const next = ids(planDeck({ ...deck, notes: [...deck.notes, ...more] }, ['school'], 0, met)).filter((id) => !met.has(id))
    const places = next.flatMap((id, i) => (id.startsWith('dlg-') ? [i] : []))
    places.forEach((p, i) => i && expect(p - places[i - 1]).toBeGreaterThan(6))
    // One he heard yesterday counts too.
    const after = ids(planDeck({ ...deck, notes: [...deck.notes, ...more] }, ['school'], 0, new Set([...met, next[places[0]]]))).filter((id) => !met.has(id) && id !== next[places[0]])
    expect(after.findIndex((id) => id.startsWith('dlg-'))).toBe(6)
  })

  it('two topics take turns', () => {
    const out = ids(planDeck(deck, ['school', 'night'])).filter((id) => /^[sn]\d/.test(id))
    expect(out.slice(0, 6)).toEqual(['s9', 'n0', 's0', 'n1', 's1', 'n2'])
  })

  it('a phrase never comes before the one it follows', () => {
    const out = planDeck(deck, ['school'])
    expect(at(out, 'e40')).toBeLessThan(at(out, 's3'))
  })

  it('a conversation waits for its words; one of another topic comes last', () => {
    const out = planDeck(deck, ['school'])
    for (const w of ['s0', 's1', 's4', 'e2']) expect(at(out, 'dlg-school')).toBeGreaterThan(at(out, w))
    expect(at(out, 'dlg-school')).toBeLessThan(60)
    expect(at(out, 'dlg-night')).toBeGreaterThan(at(out, 'e59'))
  })

  it('a level: what it leaves out is in front, and the topics are shared out over the rest', () => {
    const out = planDeck(deck, ['school'], 2)
    const skipped = deck.notes.filter((n) => !isDialogue(n) && !n.topic && n.pos < 60).map((n) => n.id)
    // Of a topic he picked, only what the level below leaves out: he's new to the classroom.
    const known = deck.notes.filter((n) => n.topic && !isDialogue(n) && n.pos < 30).map((n) => n.id)
    const phrases = ids(out).filter((id) => !id.startsWith('dlg-'))
    expect(new Set(phrases.slice(0, skipped.length + known.length))).toEqual(new Set([...skipped, ...known]))
    const rest = phrases.slice(skipped.length + known.length, skipped.length + known.length + 9)
    expect(rest.filter((id) => id.startsWith('s'))).toHaveLength(4)
  })

  it('a level: conversations whose words he all knows are spread out, and easy ones are left out', () => {
    const more = range(8).map((i) => talk(`dlg-x${i}`, 90 + i, 'e1 e2', { band: i < 2 ? 1 : 3 }))
    const out = planDeck({ ...deck, notes: [...deck.notes, ...more] }, [], 1)
    const next = out.notes.filter((n) => !levelSkips(out, n, 1))
    expect(next.map((n) => n.id)).not.toContain('dlg-x0')
    const places = next.flatMap((n, i) => (n.id.startsWith('dlg-x') ? [i] : []))
    expect(places[0]).toBe(6)
    places.forEach((p, i) => i && expect(p - places[i - 1]).toBeGreaterThan(6))
    // Practice counts from where his level starts.
    expect(levelStart(out, 1)).toBe(out.notes.findIndex((n) => !levelSkips(out, n, 1)))
  })

  it('the tiny conversations of the first weeks come 6 phrases after their last word, the others 12, and never before their band', () => {
    const place = (band: 1 | 2 | 3) => at(planDeck({ ...deck, notes: [...deck.notes, talk('dlg-new', 99, 'e1 e2', { band })] }, []), 'dlg-new')
    expect([place(1), place(2)]).toEqual([9, 15])
    const out = planDeck({ ...deck, notes: [...deck.notes, talk('dlg-new', 99, 'e1 e2', { band: 3 })] }, [])
    const before = out.notes.slice(0, at(out, 'dlg-new')).filter((n) => !isDialogue(n))
    expect(before.length).toBeGreaterThan(23)
    expect(before.at(-1)!.band).toBeGreaterThanOrEqual(2)
  })

  it('a conversation needs four of five words; one that no phrase of this order teaches stays unknown', () => {
    const place = (words: string) => at(planDeck({ ...deck, notes: [...deck.notes, talk('dlg-new', 99, words, { band: 2 })] }, []), 'dlg-new')
    expect(place('e1 e2 e3 e4 e25')).toBe(place('e1 e2 e3 e4'))
    expect(place('e1 e2 e3 e25 nowhere')).toBeGreaterThan(25)
  })

  it('a topic may start with a phrase for everyone', () => {
    const topics = deck.topics!.map((t) => (t.id === 'school' ? { ...t, first: ['e50', 'n1', 's9'] } : t))
    const out = ids(planDeck({ ...deck, topics }, ['school'])).filter((id) => !id.startsWith('dlg-'))
    expect(out.slice(4, 10).filter((_, i) => i % 2)).toEqual(['e50', 's9', 's0'])
  })

  it('a deck can keep every phrase of a picked topic at any level (topicPos, English Daily)', () => {
    const keeps: Deck = { ...deck, levels: deck.levels!.map((l) => ({ ...l, topicPos: 0 })) }
    const out = planDeck(keeps, ['school'], 2)
    expect(out.notes.filter((n) => n.topic && levelSkips(out, n, 2))).toEqual([])
    expect(out.notes.filter((n) => !n.topic && levelSkips(out, n, 2)).length).toBeGreaterThan(30)
    // Everything skipped is in front, so the first new phrases are the ones he wants.
    const next = out.notes.filter((n) => !levelSkips(out, n, 2)).sort((a, b) => a.pos - b.pos).slice(0, 9)
    expect(next.filter((n) => n.topic === 'school').length).toBeGreaterThanOrEqual(3)
  })

  it('practice cards still come after what they build on', () => {
    const withScene: Deck = { ...deck, notes: deck.notes.map((n) => (n.id === 's1' ? { ...n, scene: 'x', practice: { scene: 3 } } : n)) }
    const order = new Map(deckCards(planDeck(withScene, ['school'])).map((c) => [c.id, c.order]))
    expect(order.get(cardId('s1', 'scene'))).toBeGreaterThan(order.get(cardId('s1', 'say'))!)
  })
})

const file = new URL('../../content/deck.json', import.meta.url)
describe.runIf(existsSync(file) && readFileSync(file, 'utf8').includes('"topics"'))('the real deck', () => {
  const real = existsSync(file) ? withoutAdult(JSON.parse(readFileSync(file, 'utf8')) as Deck) : tiny
  it('any level with any topic: conversations never come in a row, and the topic starts with its hand-picked phrases', () => {
    const topics = [undefined, [], ...real.topics!.map((t) => [t.id]), real.topics!.map((t) => t.id)]
    for (const level of [0, 1, 2, 3]) {
      for (const picked of topics) {
        if (!picked && !level) continue // the deck as built: deck/build.py sees to that one
        const out = planDeck(real, picked, level)
        const next = out.notes.filter((n) => !levelSkips(out, n, level)).sort((a, b) => a.pos - b.pos)
        const say = `${picked?.join() ?? 'never asked'} at level ${level}`
        const talks = (n: number) => next.slice(0, n).filter(isDialogue).length
        expect(next.findIndex((n, i) => i > 0 && isDialogue(n) && isDialogue(next[i - 1])), say).toBe(-1)
        expect(talks(40), say).toBeLessThanOrEqual(6)
        expect(talks(16), say).toBeLessThanOrEqual(2) // the longest first day, 30 minutes
        if (picked?.length !== 1) continue
        // The ones his level doesn't leave out, every other one from the fifth phrase on (at a higher level at once).
        const places = (real.topics!.find((t) => t.id === picked[0])!.first ?? []).map((id) => next.findIndex((n) => n.id === id)).filter((i) => i >= 0)
        places.slice(0, 5).forEach((at, i) => expect(at, `${say}: its first phrases`).toBeLessThan(10 + 3 * i))
      }
    }
  }, 90_000) // some fifty orders of 4,500 phrases, on a busy computer too

  it.skipIf(process.env.CI)('plans in a moment', () => {
    const all = real.topics!.map((t) => t.id)
    const start = performance.now()
    planDeck(real, all)
    planDeck(real, [])
    // Under 100 ms on a quiet computer; a busy one gets more, seconds would be a real fault.
    expect(performance.now() - start).toBeLessThan(2500)
  })
})

const english = new URL('../../content/deck-en.json', import.meta.url)
const en = existsSync(english) ? (JSON.parse(readFileSync(english, 'utf8')) as Deck) : null
describe.runIf(en?.topics?.length)("English Daily's real deck", () => {
  it('a level never leaves out the phrases of a picked job, and they come soon', () => {
    for (const level of [0, 1, 2]) {
      for (const { id, first = [] } of en!.topics!) {
        const out = planDeck(en!, [id], level)
        expect(out.notes.filter((n) => n.topic === id && levelSkips(out, n, level))).toEqual([])
        const next = out.notes.filter((n) => !levelSkips(out, n, level)).sort((a, b) => a.pos - b.pos).slice(0, 24)
        expect(next.filter((n) => n.topic === id).length, `${id} at level ${level}`).toBeGreaterThanOrEqual(4)
        // Its first ones may be phrases for everyone that his level leaves out.
        const start = first.find((x) => !levelSkips(out, out.notes.find((n) => n.id === x)!, level))
        if (start) expect(next.map((n) => n.id)).toContain(start)
      }
    }
  }, 90_000)
})
