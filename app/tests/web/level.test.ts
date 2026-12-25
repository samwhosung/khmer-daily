import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type StudyEvent } from '@shared/api'
import { beginning, checkAdvice, checkSample, firstPhrase, inFirstDays, levelsOf, roughly, skipCount, unknownAmong } from '@web/lib/level'
import { levelSkips, SAY_LEVEL, type Deck, type Note } from '@shared/content'
import { computeStates } from '@web/lib/scheduler'
import { deck, deckWithDialogue, withLevels } from './fixtures/deck'

const at = (day: number, h: number) => new Date(2026, 0, day, h).getTime()
// Level 1 starts at note position 4 (water), level 2 at 7 (younger).
const leveled = withLevels(deck, 4, 7)
const states = (events: StudyEvent[] = [], d: Deck = leveled) => computeStates(d, events, DEFAULT_SETTINGS, at(5, 9))
const started: StudyEvent[] = [{ id: 'e1', cardId: 'hello:say', kind: 'review', rating: 3, at: at(1, 9), deviceId: 'd1' }]

describe('skipCount', () => {
  it('counts the untouched notes before the level, none for level 0 or a deck without levels', () => {
    expect(skipCount(leveled, states(), 1)).toBe(4)
    expect(skipCount(leveled, states(), 2)).toBe(7)
    expect(skipCount(leveled, states(), 0)).toBe(0)
    expect(skipCount(deck, states([], deck), 2)).toBe(0)
  })

  it('never counts a note with a card started or lined up', () => {
    expect(skipCount(leveled, states(started), 1)).toBe(3)
    const lined: StudyEvent = { id: 'e2', cardId: 'thanks:listen', kind: 'prioritize', at: at(1, 9), deviceId: 'd1' }
    expect(skipCount(leveled, states([...started, lined]), 1)).toBe(2)
  })
})

describe('what a level leaves out', () => {
  const note = (more: Partial<Note>): Note => ({ ...deck.notes[0], pos: 2, ...more })
  it('goes by the phrase’s own band: a line of band 2 in the first weeks stays for whoever knows the basics', () => {
    expect(levelSkips(leveled, note({ band: 1 }), 1)).toBe(true)
    expect(levelSkips(leveled, note({ band: 1, pos: 9 }), 1)).toBe(true)
    expect(levelSkips(leveled, note({ band: 2 }), 1)).toBe(false)
    expect(levelSkips(leveled, note({ band: 2 }), 2)).toBe(true)
    expect(levelSkips(leveled, note({ band: 1 }), 0)).toBe(false)
    expect(levelSkips(deck, note({ band: 1 }), 1)).toBe(false) // a deck without levels
  })

  it('counts a topic one level later, or never where the deck says so', () => {
    const job = note({ band: 1, topic: 'school' })
    expect([1, 2].map((l) => levelSkips(leveled, job, l))).toEqual([false, true])
    const never = { ...leveled, levels: leveled.levels!.map((l) => ({ ...l, topicPos: 0 })) }
    expect([1, 2].map((l) => levelSkips(never, job, l))).toEqual([false, false])
  })

  it('a level is offered only while 100 phrases for everyone are left', () => {
    const many = (n: number, topic?: string) => Array.from({ length: n }, (_, i) => note({ id: `p${i}`, band: 3, ...(topic && { topic }) }))
    const levels = (notes: Note[]) => levelsOf({ ...leveled, notes }).map((o) => o.level)
    // Whoever only wants to say them (SAY_LEVEL): always there.
    expect(levels(many(100))).toEqual([0, 1, 2, SAY_LEVEL])
    expect(levels([...many(99), ...many(50, 'school')])).toEqual([0, SAY_LEVEL])
    expect(levelsOf({ ...deck, notes: many(200) }).map((o) => o.level)).toEqual([0, SAY_LEVEL])
  })
})

describe('checkSample', () => {
  it('draws listen-able, untouched phrases from what the level skips, in study order', () => {
    // Before position 7: water is say-only, hello is started.
    const pool = checkSample(leveled, states(started), 2, 12, 1).map((n) => n.id)
    expect(pool).toEqual(['thanks', 'massage-good', 'so-comfy', 'want-water', 'softer'])
  })

  it('takes one from each slice, the same for the same seed', () => {
    const a = checkSample(leveled, states(), 2, 3, 42).map((n) => n.pos)
    expect(a).toHaveLength(3)
    expect(a[0]).toBeLessThan(2)
    expect(a[2]).toBeGreaterThanOrEqual(5)
    expect(checkSample(leveled, states(), 2, 3, 42).map((n) => n.pos)).toEqual(a)
  })

  it('after passing a level, only asks about what the next one adds', () => {
    expect(checkSample(leveled, states(), 2, 12, 1, 1).map((n) => n.id)).toEqual(['want-water', 'softer'])
    expect(skipCount(leveled, states(), 2, 1)).toBe(3)
  })

  it('only asks about phrases for everyone, though the level leaves out the others too', () => {
    const d = { ...withLevels(deck, 7, 7), notes: leveled.notes.map((n) => (n.id === 'so-comfy' ? { ...n, topic: 'massage' } : n)) }
    expect(checkSample(d, states([], d), 2, 12, 1).map((n) => n.id)).not.toContain('so-comfy')
    expect(skipCount(d, states([], d), 2)).toBe(7)
  })

  it('never offers a dialogue', () => {
    const d = { ...deckWithDialogue, levels: [{ level: 1, pos: 99 }] }
    expect(checkSample(d, states([], d), 1).some((n) => n.id.startsWith('dlg-'))).toBe(false)
  })
})

describe('what the score says', () => {
  it('below 80% right: too high; 11 of 12 or better: try the next', () => {
    expect([12, 11, 10, 9, 0].map((k) => checkAdvice(k, 12))).toEqual(['higher', 'higher', 'keep', 'lower', 'lower'])
    expect([5, 4, 3].map((k) => checkAdvice(k, 5))).toEqual(['higher', 'keep', 'lower'])
  })

  it('guesses how many skipped phrases he doesn’t know, in round numbers', () => {
    expect(unknownAmong(1294, 4, 12)).toBe(400)
    expect(unknownAmong(170, 4, 12)).toBe(60)
    expect(unknownAmong(7, 3, 5)).toBe(4)
    expect(unknownAmong(2, 1, 12)).toBe(1)
    expect([1153, 88, 7].map(roughly)).toEqual([1200, 90, 7])
  })
})

describe('the first days', () => {
  const answer = (day: number, h = 9, card = 'hello:say'): StudyEvent => ({ id: `d${day}-${h}`, cardId: card, kind: 'review', rating: 3, at: at(day, h), deviceId: 'd1' })
  const first = (events: StudyEvent[], day: number) => inFirstDays(events, DEFAULT_SETTINGS, at(day, 20), 'km')

  it('are the first three he studied on, however far apart', () => {
    expect(first([], 1)).toBe(true)
    expect(first([answer(1), answer(1, 10), answer(5)], 9)).toBe(true) // the 9th is his third
    expect(first([answer(1), answer(5), answer(9)], 9)).toBe(true)
    expect(first([answer(1), answer(5), answer(9)], 10)).toBe(false)
  })

  it('go by study days (2 am is still the evening before) and this app’s answers', () => {
    expect(first([answer(1), answer(2, 2), answer(2)], 3)).toBe(true)
    expect(first([answer(1), answer(2), answer(3, 9, 'en-hello:listen')], 4)).toBe(true)
  })
})

describe('firstPhrase', () => {
  const withLevel = (level: number, events: StudyEvent[] = []) => computeStates(leveled, events, { ...DEFAULT_SETTINGS, levels: { km: level } }, at(5, 9))

  it('is the first new one he both hears and says, after the level’s cutoff', () => {
    expect(firstPhrase(leveled, withLevel(0))?.id).toBe('hello')
    expect(firstPhrase(leveled, withLevel(1))?.id).toBe('want-water') // water is say-only
    expect(firstPhrase(leveled, withLevel(2))?.id).toBe('coffee')
  })

  it('is one of his topics for somebody who knows the basics, if one comes soon', () => {
    const topical: Deck = { ...leveled, notes: leveled.notes.map((n) => (n.id === 'coffee' ? { ...n, topic: 'job' } : n)) }
    const first = (level: number, topics: string[]) => firstPhrase(topical, computeStates(topical, [], { ...DEFAULT_SETTINGS, levels: { km: level } }, at(5, 9)), false, topics)?.id
    expect(first(1, ['job'])).toBe('coffee')
    expect(first(1, ['bars'])).toBe('want-water')
    expect(first(0, ['job'])).toBe('hello')
  })

  it('hello is where the course begins, at any level, until he has begun it', () => {
    expect(beginning(leveled, withLevel(2))?.id).toBe('hello')
    expect(beginning(leveled, withLevel(2, started))).toBeNull()
  })

  it('takes one the check just found missing first, and nothing once all is started', () => {
    const lined: StudyEvent = { id: 'p', cardId: 'softer:listen', kind: 'prioritize', at: at(5, 8), deviceId: 'd1' }
    expect(firstPhrase(leveled, withLevel(2, [lined]))?.id).toBe('softer')
    const only = { ...leveled, notes: leveled.notes.slice(0, 1) }
    expect(firstPhrase(only, states(started, only))).toBeNull()
  })
})
