import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Rating, type Settings, type StudyEvent } from '@shared/api'
import {
  buildQueue,
  computeStates,
  computeStats,
  dayStart,
  EXTRA_NEW_BATCH,
  isTricky,
  nextDayStart,
  todaySummary,
  tomorrowsQueue,
  type CardState,
} from '@web/lib/scheduler'
import { compareEvents } from '@web/lib/events'
import { skipCount } from '@web/lib/level'
import { deckCards, isDialogue, type Deck } from '@shared/content'
import { countKnown, knowledgeMap } from '@web/lib/knowledge'
import { liftedDay, liftGoal } from '@web/lib/lift'
import { deck, deckWithDialogue, dialogue, withLevels } from './fixtures/deck'

// Local-time dates, so the tests hold in any timezone.
const at = (day: number, h: number, m = 0) => new Date(2026, 0, day, h, m).getTime()
const MIN = 60_000

let seq = 0
const ev = (cardId: string, time: number, kind: StudyEvent['kind'] = 'review', rating?: Rating, deviceId = 'd1'): StudyEvent => ({
  id: `e${String(++seq).padStart(4, '0')}`,
  cardId,
  kind,
  at: time,
  deviceId,
  ...(kind === 'review' && { rating: rating ?? 3 }),
})
const review = (cardId: string, time: number, rating: Rating = 3) => ev(cardId, time, 'review', rating)

const settings = (patch: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, ...patch })

function queueAt(events: StudyEvent[], now: number, s = settings(), mode?: 'normal' | 'listen' | 'say' | 'extra', sessionStart?: number) {
  const sorted = [...events].sort(compareEvents)
  const states = computeStates(deck, sorted, s, now)
  return { states, queue: buildQueue(deck, states, sorted, s, now, mode, { sessionStart }) }
}

const ids = (cards: CardState[]) => cards.map((c) => c.card.id)

/** Graduate a card to review: Good, Good (learning steps), then it's due in days. */
const graduate = (cardId: string, t: number) => [review(cardId, t), review(cardId, t + 10 * MIN)]

describe('day boundary', () => {
  it('starts the study day at dayStartsAtHour, local time', () => {
    const s = settings({ dayStartsAtHour: 4 })
    expect(dayStart(at(5, 3, 59), s)).toBe(at(4, 4))
    expect(dayStart(at(5, 4), s)).toBe(at(5, 4))
    expect(nextDayStart(at(5, 23), s)).toBe(at(6, 4))
  })
})

describe('replay', () => {
  it('is deterministic and independent of input order', () => {
    const events = [
      ...graduate('hello:listen', at(5, 9)),
      review('thanks:listen', at(5, 9, 1), 1),
      review('thanks:listen', at(5, 9, 3), 3),
      review('hello:listen', at(8, 10), 2),
      ev('so-comfy:listen', at(5, 9, 30), 'suspend'),
    ]
    const now = at(9, 12)
    const a = computeStates(deck, events, settings(), now)
    const b = computeStates(deck, [...events].reverse(), settings(), now)
    const c = computeStates(deck, [...events].sort(() => 0.5 - Math.random()), settings(), now)
    expect(b).toEqual(a)
    expect(c).toEqual(a)
    expect(a.get('hello:listen')!.phase).toBe('review')
    expect(a.get('so-comfy:listen')!.suspended).toBe(true)
  })

  it('merges two offline devices to the same state whichever syncs first', () => {
    const phone = [review('hello:listen', at(5, 9)), review('hello:listen', at(5, 9, 10)), review('hello:listen', at(7, 8), 1)].map((e) => ({
      ...e,
      deviceId: 'phone',
    }))
    const laptop = [review('hello:listen', at(6, 20)), review('thanks:listen', at(6, 20, 1))].map((e) => ({ ...e, deviceId: 'laptop' }))
    const now = at(8, 12)
    const phoneFirst = computeStates(deck, [...phone, ...laptop], settings(), now)
    const laptopFirst = computeStates(deck, [...laptop, ...phone], settings(), now)
    expect(laptopFirst).toEqual(phoneFirst)
    expect(phoneFirst.get('hello:listen')!.reps).toBe(4)
  })

  it('reuses cached replays but reflects every new event', () => {
    const events = graduate('hello:listen', at(5, 9))
    const first = computeStates(deck, events, settings(), at(5, 12))
    const again = computeStates(deck, events, settings(), at(5, 12))
    expect(again.get('hello:listen')).toBe(first.get('hello:listen'))
    const more = computeStates(deck, [...events, review('hello:listen', at(8, 9), 1)], settings(), at(8, 12))
    expect(more.get('hello:listen')!.phase).toBe('relearning')
    expect(more.get('hello:listen')!.lapses).toBe(1)
  })
})

describe('days between answers', () => {
  // Times in Cambodia (UTC+7), whatever this computer's time zone.
  const at = (day: number, hour: number, minute: number) => Date.UTC(2027, 0, day, hour - 7, minute)
  const card = 'hello:listen'
  const after = (...times: number[]) => {
    const state = computeStates(deck, times.map((t) => review(card, t)), settings(), times.at(-1)! + 1).get(card)!
    return { stability: state.stability, days: Math.round((state.due! - times.at(-1)!) / 86_400_000) }
  }

  it('two answers around 7 in the morning are the same day', () => {
    expect(after(at(5, 6, 55), at(5, 7, 5))).toEqual(after(at(5, 9, 0), at(5, 9, 10)))
  })

  it('half past seven today and ten to seven tomorrow are a day apart', () => {
    const first = [at(5, 7, 20), at(5, 7, 30)]
    expect(after(...first, at(6, 6, 50))).toEqual(after(...first, at(6, 7, 40)))
  })

  it('answers from before the change count as they did', () => {
    const old = (hour: number, minute: number) => Date.UTC(2026, 10, 5, hour - 7, minute)
    expect(after(old(6, 55), old(7, 5)).days).toBeGreaterThan(after(old(9, 0), old(9, 10)).days)
  })
})

describe('tricky phrases', () => {
  const tricky = (events: StudyEvent[]) => isTricky(computeStates(deck, events, settings(), at(28, 12)).get('hello:listen')!, settings())
  it('is tricky after 3 misses in the last 8 answers, its first day aside', () => {
    const firstDay = [1, 1, 1, 3, 3].map((r, i) => review('hello:listen', at(5, 9, i), r as Rating))
    expect(tricky([])).toBe(false)
    expect(tricky(firstDay)).toBe(false)
    const two = [...firstDay, review('hello:listen', at(6, 9), 1), review('hello:listen', at(7, 9), 1)]
    expect(tricky(two)).toBe(false)
    const three = [...two, review('hello:listen', at(8, 9), 1)]
    expect(tricky(three)).toBe(true)
    // It heals: once eight newer answers push the misses out.
    expect(tricky([...three, ...[9, 10, 11, 12, 13, 14].map((d) => review('hello:listen', at(d, 9)))])).toBe(false)
  })
})

describe('daily new limit', () => {
  it('counts new cards by the day of their first review, honouring the day boundary', () => {
    const s = settings({ newPerDay: 3 })
    const intro = [review('hello:listen', at(5, 23)), review('thanks:listen', at(5, 23, 1)), review('massage-good:listen', at(5, 23, 2))]
    // 3 am is still the 5th's study day: the limit is used up.
    expect(queueAt(intro, at(6, 3), s).queue.counts.new).toBe(0)
    // After 4 am a new day begins.
    const { queue } = queueAt(intro, at(6, 4, 1), s)
    expect(queue.counts.new).toBe(3)
  })

  it('does not count re-reviews of known cards as new', () => {
    const s = settings({ newPerDay: 2 })
    const events = [...graduate('hello:listen', at(4, 9)), review('hello:listen', at(5, 10))]
    expect(queueAt(events, at(5, 11), s).queue.counts.new).toBe(2)
  })

  it('one he knows at first sight makes room for the next, up to twenty a day', () => {
    const s = settings({ newPerDay: 3 })
    const many: Deck = { ...deck, notes: Array.from({ length: 60 }, (_, i) => ({ ...deck.notes[0], id: `p${i}`, pos: i })) }
    const left = (events: StudyEvent[], now = at(5, 12)) => buildQueue(many, computeStates(many, events, s, now), events, s, now).counts.new
    const knew = (n: number) => Array.from({ length: n }, (_, i) => review(`p${i}:listen`, at(5, 9, i), 4))
    expect(left(knew(3))).toBe(3)
    expect(left([...knew(3), review('p30:listen', at(5, 10))])).toBe(2)
    expect(left(knew(20))).toBe(3)
    expect(left(knew(22))).toBe(1)
    // An Easy later on is an answer like any other.
    expect(left([review('p0:listen', at(5, 9)), review('p0:listen', at(5, 9, 10), 4)])).toBe(2)
  })
})

describe('new queue', () => {
  it('holds a say card back until its listen card was introduced on an earlier day', () => {
    const fresh = queueAt([], at(5, 9), settings({ newPerDay: 20 })).queue
    const newIds = ids(fresh.cards)
    expect(newIds).not.toContain('hello:say')
    expect(newIds).toContain('water:say') // say-only notes have no listen card to wait for
    expect(newIds.indexOf('hello:listen')).toBe(0)

    // Minutes later it would be an echo.
    expect(ids(queueAt([review('hello:listen', at(5, 9))], at(5, 9, 30)).queue.cards)).not.toContain('hello:say')
    const after = queueAt([review('hello:listen', at(4, 9))], at(5, 9, 1), settings({ newPerDay: 20 })).queue
    expect(ids(after.cards)).toContain('hello:say')
  })

  it('puts prioritized cards first, the most recently prioritized at the front', () => {
    const events = [ev('coffee:listen', at(5, 8), 'prioritize'), ev('softer:listen', at(5, 8, 5), 'prioritize')]
    const { queue, states } = queueAt(events, at(5, 9))
    expect(ids(queue.cards).slice(0, 2)).toEqual(['softer:listen', 'coffee:listen'])
    expect(states.get('coffee:listen')!.prioritized).toBe(true)
  })

  describe('while phrases are lined up', () => {
    const many: Deck = { ...deck, sayDelay: 5, notes: Array.from({ length: 40 }, (_, i) => ({ ...deck.notes[1], id: `p${i}`, pos: i })) }
    const wish = (from: number, n: number, time: number) => Array.from({ length: n }, (_, i) => ev(`p${from + i}:listen`, time, 'prioritize'))
    const run = (events: StudyEvent[], now: number, s = settings({ newPerDay: 6 }), mode?: 'extra') => {
      const sorted = [...events].sort(compareEvents)
      return ids(buildQueue(many, computeStates(many, sorted, s, now), sorted, s, now, mode, { sessionStart: now }).cards.filter((c) => c.phase === 'new')).map((id) => id.replace(':listen', ''))
    }

    it('every third new phrase is still the next one of his normal order', () => {
      expect(run(wish(20, 10, at(5, 8)), at(5, 9))).toEqual(['p20', 'p21', 'p0', 'p22', 'p23', 'p1'])
      // Too few of them left: the rest of the day is as always.
      expect(run(wish(20, 2, at(5, 8)), at(5, 9))).toEqual(['p20', 'p21', 'p0', 'p1', 'p2', 'p3'])
      expect(run(wish(20, 10, at(5, 8)), at(5, 9), settings({ newPerDay: 50 })).slice(0, 15).filter((id) => !/^p2\d/.test(id))).toEqual(['p0', 'p1', 'p2', 'p3', 'p4'])
    })

    it('today’s set stays the same whichever he answers first', () => {
      const events = wish(20, 10, at(5, 8))
      const set = run(events, at(5, 9))
      for (const first of set) {
        const left = run([...events, review(`${first}:listen`, at(5, 9))], at(5, 9, 1))
        expect([first, ...left].sort(), first).toEqual([...set].sort())
      }
    })

    it('at two a day too: the basics get their turn on the days after', () => {
      const s = settings({ newPerDay: 2 })
      const events = wish(20, 10, at(4, 8))
      const days = [5, 6, 7].map((day) => {
        const today = run(events, at(day, 9), s)
        today.forEach((id, i) => events.push(...graduate(`${id}:listen`, at(day, 9, i))))
        return today
      })
      expect(days).toEqual([['p20', 'p21'], ['p0', 'p22'], ['p23', 'p1']])
    })

    it('two places stay for phrases it’s time to say, one on a short day', () => {
      const events = [...Array.from({ length: 10 }, (_, i) => graduate(`p${i}:listen`, at(4, 9, i))).flat(), ...wish(20, 10, at(5, 8))]
      const day = run(events, at(5, 9))
      expect(day.filter((id) => id.endsWith(':say'))).toEqual(['p0:say', 'p1:say'])
      expect(day.filter((id) => /^p2\d$/.test(id))).toHaveLength(3)
      // The day's set, also once he has begun it.
      for (const first of day) {
        const card = first.includes(':') ? first : `${first}:listen`
        expect([first, ...run([...events, review(card, at(5, 9))], at(5, 9, 1))].sort(), first).toEqual([...day].sort())
      }
      expect(run(events, at(5, 9), settings({ newPerDay: 3 })).filter((id) => id.endsWith(':say'))).toHaveLength(1)
    })

    it('a day with more to say than those two places keeps its plan as well, answer by answer', () => {
      let events = [...Array.from({ length: 10 }, (_, i) => graduate(`p${i}:listen`, at(4, 9, i))).flat(), ...wish(20, 5, at(5, 8))]
      const s = settings({ newPerDay: 12 })
      const day = run(events, at(5, 9), s)
      expect(day.filter((id) => id.endsWith(':say')).length).toBeGreaterThan(2)
      const came: string[] = []
      for (let i = 0; i < 12; i++) {
        // What he says for the first time first, then the rest.
        const left = run(events, at(5, 9, i), s)
        const id = left.find((x) => x.endsWith(':say')) ?? left[0]
        came.push(id)
        events = [...events, ...graduate(id.includes(':') ? id : `${id}:listen`, at(5, 9, i))]
      }
      expect(came.sort()).toEqual([...day].sort())
    })

    it('lined up after today’s session, "Start now" brings those: he has had the basics today', () => {
      const done = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5'].flatMap((id, i) => graduate(`${id}:listen`, at(5, 9, i)))
      expect(run([...done, ...wish(20, 10, at(5, 10))], at(5, 11), undefined, 'extra')).toEqual(['p20', 'p21', 'p22', 'p23', 'p24'])
    })
  })

  it('a phrase it isn’t time to say yet waits, also where its place in the deck comes first', () => {
    // Topics and new decks move phrases overnight: the one he heard last now stands in front.
    const many: Deck = { ...deck, sayDelay: 5, notes: Array.from({ length: 40 }, (_, i) => ({ ...deck.notes[1], id: `p${i}`, pos: i })) }
    const events = [1, 2, 3, 4, 5, 0].flatMap((n, i) => graduate(`p${n}:listen`, at(4, 9, i))).sort(compareEvents)
    const s = settings({ newPerDay: 6 })
    const { cards } = buildQueue(many, computeStates(many, events, s, at(5, 9)), events, s, at(5, 9))
    expect(ids(cards.filter((c) => c.phase === 'new'))).toEqual(['p1:say', 'p6:listen', 'p2:say', 'p7:listen', 'p3:say', 'p8:listen'])
  })

  it('answers from tomorrow (the phone’s clock was ahead for a while) don’t use up today’s new phrases', () => {
    const s = settings({ newPerDay: 2 })
    const first = queueAt([], at(5, 9), s).queue.cards.map((c) => c.card.id)
    const ahead = first.slice(0, 2).map((id) => review(id, at(6, 9)))
    expect(queueAt(ahead, at(5, 10), s).queue.counts.new).toBe(2)
    expect(queueAt(ahead, at(5, 10), s, 'extra', at(5, 10)).queue.counts.new).toBe(EXTRA_NEW_BATCH)
    // On the day they carry, they count.
    expect(queueAt(ahead, at(6, 10), settings({ newPerDay: 3 })).queue.counts.new).toBe(1)
  })

  it('extra mode adds a batch of new cards beyond today’s limit, counted per session', () => {
    const s = settings({ newPerDay: 2 })
    const intro = [review('hello:listen', at(5, 9)), review('thanks:listen', at(5, 9, 1))]
    expect(queueAt(intro, at(5, 10), s).queue.counts.new).toBe(0)
    const sessionStart = at(5, 10)
    const extra = queueAt(intro, at(5, 10), s, 'extra', sessionStart).queue
    expect(extra.counts.new).toBe(EXTRA_NEW_BATCH)
    // Introducing one during the session uses up one of the batch.
    const later = queueAt([...intro, review('massage-good:listen', at(5, 10, 1))], at(5, 10, 2), s, 'extra', sessionStart).queue
    expect(later.counts.new).toBe(EXTRA_NEW_BATCH - 1)
  })

  it('filters by card kind in listen and say modes', () => {
    const { queue } = queueAt([review('hello:listen', at(4, 9))], at(5, 9, 1), settings({ newPerDay: 20 }), 'say')
    expect(queue.cards.every((c) => c.card.kind === 'say')).toBe(true)
    expect(ids(queue.cards)).toContain('hello:say')
  })
})

describe('session order', () => {
  it('never shows both cards of a note back to back, nor right after the last answer', () => {
    // Both cards of hello and thanks are review cards due; hello:listen was just answered (Again).
    const events = [
      ...graduate('hello:listen', at(1, 9)),
      ...graduate('hello:say', at(1, 9, 1)),
      ...graduate('thanks:listen', at(1, 9, 2)),
      ...graduate('thanks:say', at(1, 9, 3)),
      review('hello:listen', at(10, 8), 1),
    ]
    const { queue } = queueAt(events, at(10, 8, 1), settings({ newPerDay: 0 }))
    const notes = queue.cards.map((c) => c.card.noteId)
    expect(notes).toHaveLength(4)
    expect(notes[0]).not.toBe('hello')
    for (let i = 1; i < notes.length; i++) expect(notes[i]).not.toBe(notes[i - 1])
  })

  it('mixes about one new card per three reviews', () => {
    const events = ['hello:listen', 'thanks:listen', 'hello:say', 'so-comfy:listen', 'thanks:say', 'want-water:listen'].flatMap((id, i) =>
      graduate(id, at(1, 9, i)),
    )
    const { queue } = queueAt(events, at(20, 9), settings({ newPerDay: 2 }))
    const pattern = queue.cards.map((c) => (c.phase === 'new' ? 'N' : 'R')).join('')
    expect(pattern).toBe('RRRNRRRN')
  })

  it('brings learning cards back when due, and keeps soon-due ones at the end', () => {
    const t = at(5, 9)
    const events = [...graduate('thanks:listen', at(1, 9)), ...graduate('so-comfy:listen', at(1, 9, 1)), review('hello:listen', t, 3)]
    const soon = queueAt(events, t + MIN, settings({ newPerDay: 0 })).queue
    expect(soon.counts.learning).toBe(1)
    expect(ids(soon.cards).at(-1)).toBe('hello:listen')
    // Ten minutes and another answer later, it's due and jumps the queue.
    const due = queueAt([...events, review('thanks:listen', t + 5 * MIN)], t + 11 * MIN, settings({ newPerDay: 0 })).queue
    expect(ids(due.cards)[0]).toBe('hello:listen')
  })

  it('caps reviews at maxReviewsPerDay, counting reviews already done today', () => {
    const events = ['hello:listen', 'thanks:listen', 'so-comfy:listen'].flatMap((id, i) => graduate(id, at(1, 9, i)))
    const s = settings({ maxReviewsPerDay: 2, newPerDay: 0 })
    expect(queueAt(events, at(20, 9), s).queue.counts.review).toBe(2)
    const doneOne = [...events, review('hello:listen', at(20, 9))]
    expect(queueAt(doneOne, at(20, 9, 1), s).queue.counts.review).toBe(1)
  })
})

describe('card actions', () => {
  it('bury hides a card until the next day boundary', () => {
    const events = [...graduate('hello:listen', at(1, 9)), ev('hello:listen', at(20, 10), 'bury')]
    const s = settings({ newPerDay: 0 })
    expect(ids(queueAt(events, at(20, 23), s).queue.cards)).not.toContain('hello:listen')
    expect(ids(queueAt(events, at(21, 3, 59), s).queue.cards)).not.toContain('hello:listen')
    const { queue, states } = queueAt(events, at(21, 4), s)
    expect(ids(queue.cards)).toContain('hello:listen')
    expect(states.get('hello:listen')!.buriedUntil).toBeNull()
  })

  it('suspend removes a card until unsuspended', () => {
    const s = settings({ newPerDay: 0 })
    const events = [...graduate('hello:listen', at(1, 9)), ev('hello:listen', at(2, 9), 'suspend')]
    expect(ids(queueAt(events, at(20, 9), s).queue.cards)).not.toContain('hello:listen')
    expect(ids(queueAt([...events, ev('hello:listen', at(3, 9), 'unsuspend')], at(20, 9), s).queue.cards)).toContain('hello:listen')
  })

  it('a phrase hidden before its first answer stays away on both sides; one he has answered loses only that card', () => {
    const fresh = [ev('hello:listen', at(1, 9), 'suspend')]
    for (const day of [1, 2, 9]) expect(ids(queueAt(fresh, at(day, 10)).queue.cards).filter((id) => id.startsWith('hello:'))).toEqual([])
    const answered = [...graduate('hello:listen', at(1, 9)), ev('hello:listen', at(2, 9), 'suspend')]
    expect(ids(queueAt(answered, at(9, 9)).queue.cards)).toContain('hello:say')
  })

  it('forget resets a card to new and returns it to the new queue in card order', () => {
    const events = [...graduate('hello:listen', at(1, 9)), review('hello:listen', at(5, 9)), ev('hello:listen', at(6, 9), 'forget')]
    const { states, queue } = queueAt(events, at(6, 10))
    const s = states.get('hello:listen')!
    expect(s.phase).toBe('new')
    expect(s.due).toBeNull()
    expect(s.reps).toBe(0)
    expect(s.introducedAt).toBeNull()
    expect(s.history).toHaveLength(3)
    expect(ids(queue.cards)[0]).toBe('hello:listen')
  })
})

describe('summaries', () => {
  it('forecasts tomorrow and computes stats', () => {
    const events = [...graduate('hello:listen', at(5, 9)), review('thanks:listen', at(5, 9, 5), 1)].map((e) => ({ ...e, durationMs: 6000 }))
    const now = at(5, 12)
    const states = computeStates(deck, events, settings(), now)
    // thanks:listen is relearning (due in minutes); hello:listen is due in ~2 days. 10 new cards are introducible.
    expect(tomorrowsQueue(deck, [...events].sort(compareEvents), settings(), now).queue.counts).toMatchObject({ learning: 1, review: 0, new: 10 })
    const log = { events: [...events].sort(compareEvents), unsynced: new Set<string>(), version: 1, loaded: true }
    const stats = computeStats(deck, states, log, settings(), now, 7)
    expect(stats.byDay).toHaveLength(7)
    // Three answers, two phrases; a day with an answer never shows 0 minutes.
    expect(stats.byDay.at(-1)).toEqual({ day: dayStart(now, settings()), phrases: 2, minutes: 1 })
    expect(stats).toMatchObject({ daysPracticed: 1, retention30: null })
    expect(stats.streak.current).toBe(1)
  })

  it('count only this deck’s course: English Daily answers in the same account never add to Khmer Daily’s streak', () => {
    const now = at(5, 12)
    const events = [review('en-hello:listen', at(3, 9)), review('en-hello:listen', at(4, 9)), review('hello:listen', at(5, 9))]
    const log = { events: [...events].sort(compareEvents), unsynced: new Set<string>(), version: 7, loaded: true }
    const states = computeStates(deck, log.events, settings(), now)
    const stats = computeStats(deck, states, log, settings(), now, 7)
    expect(stats.streak.current).toBe(1)
    expect(stats.byDay.reduce((a, d) => a + d.phrases, 0)).toBe(1)
    const en = computeStats({ ...deck, course: 'en' }, states, log, settings(), now, 7)
    expect(en.streak.current).toBe(2) // its own two days; today's Khmer answer doesn't extend it
  })
})

describe('how far along he is', () => {
  const logOf = (events: StudyEvent[]) => ({ events: [...events].sort(compareEvents), unsynced: new Set<string>(), version: 1, loaded: true })
  const summary = (events: StudyEvent[], now: number, s = settings()) => {
    const log = logOf(events)
    return todaySummary(deck, computeStates(deck, log.events, s, now), log, s, now)
  }

  it('counts phrases: new, said for the first time, to review, and the ones that only come once more', () => {
    const s = settings({ newPerDay: 2, practicePerDay: 0 })
    const old = graduate('thanks:listen', at(1, 9))
    const start = summary(old, at(5, 9), s)
    expect(start).toMatchObject({ work: { new: 2, say: 0, review: 1, practice: 0 }, onceMore: 0, studiedToday: false, counts: { new: 2, review: 1 } })
    const some = [...old, review('thanks:listen', at(5, 9)), review('hello:listen', at(5, 9, 1))]
    const mid = summary(some, at(5, 9, 2), s)
    expect(mid).toMatchObject({ work: { new: 1, say: 0, review: 1, practice: 0 }, onceMore: 0, studiedToday: true, counts: { new: 1, learning: 1, review: 0 } })
    const all = [...some, review('hello:listen', at(5, 9, 12))]
    expect(summary(all, at(5, 9, 13), s)).toMatchObject({ work: { new: 1, say: 0, review: 0, practice: 0 }, counts: { learning: 0 } })
    const last = [...all, review('massage-good:listen', at(5, 9, 14), 1)]
    expect(summary(last, at(5, 9, 15), s)).toMatchObject({ onceMore: 1, extra: 0 })
    expect(summary([...last, review('massage-good:listen', at(5, 9, 16)), review('massage-good:listen', at(5, 9, 27))], at(5, 9, 28), s)).toMatchObject({ onceMore: 0, extra: EXTRA_NEW_BATCH })
  })

  it('says “Almost done” only when three answers are left at most', () => {
    const s = settings({ newPerDay: 4, practicePerDay: 0 })
    // Missed at the first question: two more answers each.
    const missed = (n: number) => ['hello', 'thanks', 'massage-good', 'so-comfy'].map((id, i) => review(`${id}:listen`, at(5, 9, i), i < n ? 1 : 3))
    expect(summary(missed(1), at(5, 9, 5), s)).toMatchObject({ onceMore: 4, almost: false })
    const three = [...missed(1), ...['massage-good', 'so-comfy'].map((id) => review(`${id}:listen`, at(5, 9, 14)))]
    expect(summary(three, at(5, 9, 15), s)).toMatchObject({ onceMore: 2, almost: true })
  })

  it('estimates the time from his own pace, and one long pause doesn’t count', () => {
    const s = settings({ newPerDay: 10, practicePerDay: 0 })
    const slow = (ms: number, last = ms) =>
      ['hello', 'thanks', 'so-comfy', 'want-water', 'softer', 'massage-good'].map((id, i) => ({ ...review(`${id}:listen`, at(3, 9, i)), durationMs: i === 5 ? last : ms }))
    // Ten new cards, three answers each, plus what's still in its steps.
    const quick = summary(slow(3_000), at(4, 9), s).minutes
    const steady = summary(slow(20_000), at(4, 9), s).minutes
    expect(steady).toBeGreaterThan(quick)
    expect(summary(slow(20_000, 60_000), at(4, 9), s).minutes).toBeLessThanOrEqual(Math.ceil(steady * 1.4))
    // After weeks away it's still his pace.
    expect(summary(slow(20_000), at(28, 9), s).minutes).toBe(steady)
    expect(summary(slow(3_000), at(28, 9), s).minutes).toBe(quick)
    // Nothing to go by yet: six new cards, 3 answers of 12 s each, and a first look at five phrases (one card is the say side of another).
    const first = summary([], at(4, 9), settings({ newPerDay: 6 }))
    expect(first.waiting.size).toBe(6)
    expect(first.minutes).toBe(5)
  })

  it('counts whole phrases: known well needs every card, and a tricky one isn’t', () => {
    // Good every time it's due: the interval passes 21 days.
    const often = (id: string) => [...graduate(id, at(1, 9)), review(id, at(4, 9)), review(id, at(18, 9)), review(id, at(75, 9))]
    const now = at(76, 12)
    const phrases = (events: StudyEvent[]) => countKnown(deck.notes, knowledgeMap(deck, computeStates(deck, [...events].sort(compareEvents), settings(), now), settings()))
    const total = deck.notes.length
    expect(phrases(often('hello:listen'))).toEqual({ total, started: 1, known: 0, tricky: 0 }) // saying it isn't there yet
    expect(phrases([...often('hello:listen'), ...often('hello:say')])).toEqual({ total, started: 1, known: 1, tricky: 0 })
    const missed = [70, 71, 72].map((d) => review('hello:say', at(d, 9), 1))
    expect(phrases([...often('hello:listen'), ...often('hello:say'), ...missed])).toEqual({ total, started: 1, known: 0, tricky: 1 })
  })
})

describe('catching up', () => {
  // 100 say-only phrases, learned over ten days (10 cards and 20 answers a day), then nothing.
  const big: Deck = { ...deck, notes: Array.from({ length: 150 }, (_, i) => ({ ...deck.notes[4], id: `n${i}`, pos: i })) }
  const s = settings({ practicePerDay: 5 })
  const learned = Array.from({ length: 100 }, (_, i) => graduate(`n${i}:say`, at(1 + Math.floor(i / 10), 9, i % 10))).flat()
  const run = (events: StudyEvent[], now: number, set = s, mode?: 'normal' | 'extra', doAll?: boolean) => {
    const sorted = [...events].sort(compareEvents)
    const states = computeStates(big, sorted, set, now)
    return { states, queue: buildQueue(big, states, sorted, set, now, mode, { sessionStart: now, doAll }), forecast: tomorrowsQueue(big, sorted, set, now).queue.counts }
  }
  const back = at(30, 9)
  afterEach(() => liftedDay.set(null))

  it('gives a goal and nothing new when far more than usual is waiting', () => {
    const { queue } = run(learned, back)
    expect(queue.catchUp).toEqual({ goal: 60, all: 100 })
    expect(queue.counts).toEqual({ new: 0, learning: 0, review: 60, practice: 0 })
    // More new phrases are still there for the asking, on the same goal.
    expect(run(learned, back, s, 'extra').queue.counts).toMatchObject({ new: EXTRA_NEW_BATCH, review: 60 })
    // An ordinary day has neither.
    const usual = run(learned.filter((e) => e.at < at(3, 0)), at(3, 9)).queue
    expect(usual.catchUp).toBeNull()
    expect(usual.counts.new).toBe(15)
  })

  it('stays a catch-up day while he works through it, on the same cards, and ends at the goal', () => {
    const chosen = ids(run(learned, back).queue.cards)
    const first = [...chosen].reverse().slice(0, 25).map((id, i) => review(id, back + i * MIN))
    const mid = run([...learned, ...first], back + 30 * MIN).queue
    expect(mid.catchUp).toEqual({ goal: 60, all: 75 })
    expect([...ids(mid.cards), ...first.map((e) => e.cardId)].sort()).toEqual([...chosen].sort())
    // Putting cards away doesn't end it either: here the pile drops to 55, under the 60 it takes.
    for (const kind of ['bury', 'suspend'] as const) {
      const away = chosen.slice(0, 45).map((id) => ev(id, back, kind))
      const { queue } = run([...learned, ...away], back + MIN)
      expect(queue.catchUp, kind).toEqual({ goal: 60, all: 55 })
      expect(queue.counts, kind).toMatchObject({ new: 0, review: 55 })
    }
    // Suspended before today, they're not part of the pile.
    const before = chosen.slice(0, 45).map((id) => ev(id, at(29, 9), 'suspend'))
    expect(run([...learned, ...before], back).queue.catchUp).toBeNull()
    const all = chosen.map((id, i) => review(id, back + i * MIN))
    expect(run([...learned, ...all], back + 70 * MIN).queue).toMatchObject({ cards: [], catchUp: { goal: 60, all: 40 } })
  })

  it('“Do all” lifts the goal for that day only; new phrases still wait', () => {
    liftGoal(dayStart(back, s))
    const { queue } = run(learned, back)
    expect(queue.catchUp).toEqual({ goal: null, all: 100 })
    expect(queue.counts).toMatchObject({ new: 0, review: 100 })
    expect(run(learned, at(31, 9)).queue.catchUp).toEqual({ goal: 60, all: 100 })
  })

  it('keeps the goal within the daily maximum, says how many really wait, and “Do all” means all', () => {
    // 340 waiting, more than the 200 a day.
    const pile: Deck = { ...deck, notes: Array.from({ length: 400 }, (_, i) => ({ ...deck.notes[4], id: `n${i}`, pos: i })) }
    const many = (perDay: number) => Array.from({ length: 340 }, (_, i) => graduate(`n${i}:say`, at(1 + Math.floor(i / perDay), 9, i % perDay))).flat()
    const go = (events: StudyEvent[], now: number, doAll = false) => {
      const sorted = [...events].sort(compareEvents)
      return buildQueue(pile, computeStates(pile, sorted, s, now), sorted, s, now, 'normal', { doAll })
    }
    const some = go(many(34), at(60, 9))
    expect(some).toMatchObject({ catchUp: { goal: 60, all: 340 }, counts: { review: 60, new: 0 } })
    const done = some.cards.map((c, i) => review(c.card.id, at(60, 9, i)))
    expect(go([...many(34), ...done], at(60, 11))).toMatchObject({ cards: [], catchUp: { goal: 60, all: 280 } })
    expect(go([...many(34), ...done], at(60, 11), true)).toMatchObject({ catchUp: { goal: null, all: 280 }, counts: { review: 280 } })
    // 170 cards on a usual day would make the goal 213.
    expect(go(many(170), at(60, 9))).toMatchObject({ catchUp: { goal: 200, all: 340 }, counts: { review: 200 } })
  })

  it('saves the fading ones first; a phrase known for long can wait, and one long lost comes last', () => {
    // n0 is well known and due, n1 was learned last week, n2 was learned once, years ago.
    const events = [
      ...learned.filter((e) => !['n0:say', 'n1:say', 'n2:say'].includes(e.cardId)),
      ...graduate('n0:say', at(1, 9)),
      ...[4, 18, 75].map((d) => review('n0:say', at(d, 9))),
      ...graduate('n1:say', at(293, 9)),
      ...graduate('n2:say', at(-3000, 9)),
    ]
    const order = ids(run(events, at(300, 9), settings({ newPerDay: 0 }), 'normal', true).queue.cards)
    expect(order).toHaveLength(100)
    expect(order.slice(0, 2)).toEqual(['n1:say', 'n0:say'])
    expect(order.indexOf('n0:say')).toBeLessThan(order.indexOf('n2:say'))
    expect(order.at(-1)).toBe('n2:say')
  })

  it('forecasts no new cards for another catch-up day tomorrow', () => {
    expect(run(learned, at(29, 9)).forecast).toMatchObject({ review: 60, new: 0 })
    expect(run(learned.filter((e) => e.at < at(3, 0)), at(2, 12)).forecast.new).toBe(15)
  })
})

describe('dialogues', () => {
  it('are ordinary listen cards: one listen card at the note’s position, no say card, normal FSRS steps', () => {
    expect(isDialogue(dialogue)).toBe(true)
    expect(deck.notes.some(isDialogue)).toBe(false)
    const cards = deckCards(deckWithDialogue).filter((c) => c.noteId === dialogue.id)
    expect(cards).toEqual([{ id: 'dlg-water:listen', noteId: 'dlg-water', kind: 'listen', order: dialogue.pos }])

    const s = settings({ newPerDay: 50 })
    const replay = (events: StudyEvent[], now: number) => {
      const sorted = [...events].sort(compareEvents)
      const states = computeStates(deckWithDialogue, sorted, s, now)
      return { states, queue: buildQueue(deckWithDialogue, states, sorted, s, now) }
    }
    // New: in the new queue in card order (last here), or first once prioritized.
    const fresh = replay([], at(5, 9)).queue
    expect(ids(fresh.cards)).toContain('dlg-water:listen')
    expect(ids(fresh.cards)).not.toContain('dlg-water:say')
    const prio = replay([ev('dlg-water:listen', at(5, 8), 'prioritize')], at(5, 9)).queue
    expect(ids(prio.cards)[0]).toBe('dlg-water:listen')

    // Answered like any card: learning, then review after two Got its.
    const once = replay([review('dlg-water:listen', at(5, 9))], at(5, 9, 1)).states.get('dlg-water:listen')!
    expect(once.phase).toBe('learning')
    const twice = replay(graduate('dlg-water:listen', at(5, 9)), at(5, 10)).states.get('dlg-water:listen')!
    expect(twice.phase).toBe('review')
    expect(twice.scheduledDays).toBeGreaterThanOrEqual(1)
  })
})

describe('starting level', () => {
  // Level 1 starts at note position 4 (water), level 2 at 7 (younger).
  const leveled = withLevels(deck, 4, 7)
  const run = (events: StudyEvent[], level: number, now = at(5, 9)) => {
    const s = settings({ newPerDay: 50, levels: { km: level } })
    const sorted = [...events].sort(compareEvents)
    const states = computeStates(leveled, sorted, s, now)
    return { states, queue: buildQueue(leveled, states, sorted, s, now), forecast: tomorrowsQueue(leveled, sorted, s, now).queue.counts }
  }
  const notesOf = (cards: CardState[]) => [...new Set(cards.map((c) => c.card.noteId))]

  it('level 0 (or a deck without levels) skips nothing', () => {
    expect(notesOf(run([], 0).queue.cards)).toContain('hello')
    const s = settings({ newPerDay: 50, levels: { km: 2 } })
    expect(notesOf(buildQueue(deck, computeStates(deck, [], s, at(5, 9)), [], s, at(5, 9)).cards)).toContain('hello')
  })

  it('leaves out the new cards of notes before the cutoff, from the queue and the forecast', () => {
    const { queue, states, forecast } = run([], 1)
    expect(notesOf(queue.cards)).toEqual(['water', 'want-water', 'softer', 'younger', 'coffee', 'thanks-much'])
    expect(states.get('hello:listen')!.skipped).toBe(true)
    expect(states.get('water:say')!.skipped).toBe(false)
    expect(forecast.new).toBe(deckCards(deck).filter((c) => !['hello', 'thanks', 'massage-good', 'so-comfy'].includes(c.noteId) && !(c.kind === 'say' && deck.notes.find((n) => n.id === c.noteId)!.dir === 'LS')).length)
    expect(notesOf(run([], 2).queue.cards)).toEqual(['younger', 'coffee', 'thanks-much'])
  })

  it('never skips a note already started (either card), and keeps reviewing it', () => {
    const events = [...graduate('hello:listen', at(1, 9)), review('thanks:say', at(1, 9))]
    const { states, queue } = run(events, 2, at(5, 9))
    for (const id of ['hello:listen', 'hello:say', 'thanks:say']) expect(states.get(id)!.skipped).toBe(false)
    expect(ids(queue.cards)).toEqual(expect.arrayContaining(['hello:say', 'thanks:say']))
    // He says "thank you" already: he isn't asked what it means as if it were new.
    expect(states.get('thanks:listen')!.skipped).toBe(true)
  })

  it('a missed situation brings the phrase it was left out with, as a new one, until he gets it right', () => {
    const withScene: Deck = { ...leveled, notes: leveled.notes.map((n) => (n.id === 'hello' ? { ...n, scene: 'You meet a friend.', practice: { scene: 0.5 } } : n)) }
    const s = settings({ newPerDay: 50, levels: { km: 1 } })
    const left = (events: StudyEvent[]) => {
      const states = computeStates(withScene, events, s, at(5, 9))
      const listen = ids(buildQueue(withScene, states, events, s, at(5, 9)).cards).includes('hello:listen')
      expect(listen).toBe(!states.get('hello:listen')!.skipped)
      expect(skipCount(withScene, states, 1)).toBe(listen ? 3 : 4)
      return !listen
    }
    const missed = review('hello:scene', at(4, 9), 1)
    expect(left([])).toBe(true)
    expect(left([review('hello:scene', at(4, 9))])).toBe(true)
    expect(left([missed])).toBe(false)
    expect(left([missed, review('hello:scene', at(5, 8))])).toBe(true)
  })

  it('a prioritized card from the skipped part comes first, and then its say card follows normally', () => {
    const { queue } = run([ev('so-comfy:listen', at(5, 8), 'prioritize')], 2)
    expect(ids(queue.cards)[0]).toBe('so-comfy:listen')
    const after = run([ev('so-comfy:listen', at(5, 8), 'prioritize'), review('so-comfy:listen', at(5, 8, 30))], 2, at(5, 9))
    expect(after.states.get('so-comfy:say')!.skipped).toBe(false)
    // Not minutes later, as an echo: from the next day on.
    expect(ids(after.queue.cards)).not.toContain('so-comfy:say')
    expect(ids(run([ev('so-comfy:listen', at(5, 8), 'prioritize'), review('so-comfy:listen', at(5, 8, 30))], 2, at(6, 9)).queue.cards)).toContain('so-comfy:say')
  })

  it('changing the level later only changes which untouched cards are offered', () => {
    const events = graduate('hello:listen', at(1, 9))
    const low = run(events, 0, at(5, 9))
    const high = run(events, 2, at(5, 9))
    expect(high.states.get('hello:listen')).toMatchObject({ phase: low.states.get('hello:listen')!.phase, due: low.states.get('hello:listen')!.due })
  })
})
