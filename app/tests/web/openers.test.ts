// The Today greeting (lib/openers.ts).
import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Settings, type StudyEvent } from '@shared/api'
import type { Deck } from '@shared/content'
import { openerFor, OPENERS } from '@web/lib/openers'
import { buildQueue, computeStates } from '@web/lib/scheduler'
import { deck as base } from './fixtures/deck'

// English Daily's openers have en- ids: each deck has its own only.
const withOpeners = (ids: string[]): Deck => ({ ...base, levels: [{ level: 1, pos: 50 }], notes: [...base.notes, ...ids.map((id, i) => ({ ...base.notes[0], id, pos: 20 + i }))] })
const ids = OPENERS.map(([id]) => id).filter((id) => !id.startsWith('en-'))
const deck = withOpeners(ids)
const at = (day: number, h: number) => new Date(2026, 0, day, h).getTime()
/** Easy the first time: not due again for a week or so. */
const met = (id: string, t: number, rating: 1 | 4 = 4): StudyEvent => ({ id: `o-${id}-${t}`, cardId: `${id}:listen`, kind: 'review', rating, at: t, deviceId: 'd' })

const opener = (events: StudyEvent[], now: number, patch: Partial<Settings> = {}, d = deck) => {
  const s = { ...DEFAULT_SETTINGS, newPerDay: 0, ...patch }
  const states = computeStates(d, events, s, now)
  const waiting = new Set(buildQueue(d, states, events, s, now).cards.map((c) => c.card.noteId))
  return openerFor(d, states, s, now, waiting)?.id ?? null
}
const all = ids.map((id) => met(id, at(5, 9)))

describe('greeting', () => {
  it('fits the hour', () => {
    expect(opener(all, at(9, 12))).toBe('eaten-yet')
    expect(['where-going', 'off-again-q']).toContain(opener(all, at(9, 15)))
    expect(opener(all, at(9, 23))).toBe('asleep-yet')
    expect(opener(all, at(9, 2))).toBe('asleep-yet')
    expect(opener(all, at(9, 5))).toBe('slept-well-q')
    for (let h = 0; h < 24; h++) expect(opener(all, at(9, h)), `at ${h}`).not.toBeNull()
  })

  it('uses only phrases met before today, and a plain hello (null) until there are any', () => {
    expect(opener([], at(9, 12))).toBeNull()
    expect(opener([met('eaten-yet', at(9, 11))], at(9, 12))).toBeNull()
    expect(opener([met('eaten-yet', at(8, 11))], at(9, 12))).toBe('eaten-yet')
    // Nothing for this hour: a "how are you?" always fits, "have you eaten?" doesn't.
    expect(opener([met('eaten-yet', at(8, 11))], at(9, 23))).toBeNull()
    expect(opener([met('how-are-you', at(8, 11))], at(9, 23))).toBe('how-are-you')
  })

  it('takes a phrase his level skipped as known, after his first day', () => {
    const level = { levels: { km: 1 } }
    expect(opener([], at(9, 12), level)).toBeNull()
    expect(opener([met('coffee', at(8, 9))], at(9, 12), level)).toBe('eaten-yet')
  })

  it('never gives away a card he still has to answer today, nor one he just did', () => {
    const now = at(9, 12)
    const lapsed = [met('eaten-yet', at(5, 9)), met('eaten-yet', at(6, 9), 1)] // due again since the 6th
    expect(opener(lapsed, now)).toBeNull()
    expect(opener([...lapsed, met('how-are-you', at(5, 9))], now)).toBe('how-are-you') // the one that always fits
    // Answered: still not today, so the greeting doesn't change halfway. Tomorrow it's back.
    expect(opener([...lapsed, met('eaten-yet', at(9, 11))], now)).toBeNull()
    expect(opener([...lapsed, met('eaten-yet', at(9, 11))], at(10, 12))).toBe('eaten-yet')
    // Its other card is new and comes today.
    expect(opener([met('eaten-yet', at(5, 9))], now)).toBe('eaten-yet')
    expect(opener([met('eaten-yet', at(5, 9))], now, { newPerDay: 50 })).toBeNull()
  })

  it('English Daily: the greeting of the hour, "How are you?" when he hasn’t met it', () => {
    const en = OPENERS.map(([id]) => id).filter((id) => id.startsWith('en-'))
    const deck = withOpeners([...en, 'en-how-are-you'])
    const say = (day: number, h: number, known: string[] = en) => opener(known.map((id) => met(id, at(5, 9))), at(day, h), {}, deck)
    expect(say(9, 7)).toBe('en-good-morning')
    expect(new Set([say(9, 14), say(10, 14)])).toEqual(new Set(['en-good-afternoon', 'en-hows-it-going']))
    expect(say(9, 18)).toBe('en-good-evening')
    expect(say(9, 23)).toBe('en-good-evening') // "Good night" is for leaving
    expect(say(9, 7, ['en-how-are-you', 'en-good-evening'])).toBe('en-how-are-you')
    for (let h = 0; h < 24; h++) expect(say(9, h), `at ${h}`).not.toBeNull()
  })

  it('takes turns by day when several fit, and stays the same within the hour', () => {
    const two = [met('where-going', at(5, 9)), met('off-again-q', at(5, 9))]
    expect(opener(two, at(9, 15))).toBe(opener(two, at(9, 15) + 50 * 60_000))
    expect(new Set([opener(two, at(9, 15)), opener(two, at(10, 15))]).size).toBe(2)
  })
})
