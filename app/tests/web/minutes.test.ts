// Minutes a day (lib/minutes.ts, decisions/0019): new cards fill the time today's reviews leave.
import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, NEW_PERSON, type Rating, type Settings, type StudyEvent } from '@shared/api'
import type { Deck } from '@shared/content'
import type { Activity } from '@web/lib/day'
import { liftedDay } from '@web/lib/lift'
import { choiceOf, CHOICES, fullDayGoal, mostNew, newToday, roomFor } from '@web/lib/minutes'
import { buildQueue, computeStates, EXTRA_NEW_BATCH, todaySummary, tomorrowsQueue, type StudyMode } from '@web/lib/scheduler'
import { total as phrases } from '@web/lib/work'
import { deck } from './fixtures/deck'

const at = (day: number, h: number, m = 0, s = 0) => new Date(2026, 0, day, h, m, s).getTime()
const day = (n: number) => at(n, 4)
const chose = (minutesPerDay: number, more: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, ...NEW_PERSON, minutesPerDay, ...more })

describe('how much fits', () => {
  const TODAY = day(60)
  const none: Activity = new Map()
  /** `n` study days up to yesterday, each with `cards` cards (`fresh` of them new) at `seconds` a review. */
  const days = (n: number, cards: number, fresh: number, seconds: number): Activity =>
    new Map(Array.from({ length: n }, (_, i) => [day(59 - i), { reviews: cards, cards, phrases: cards, fresh, ms: 1000 * seconds * (cards + 2 * fresh), freshMs: 3000 * seconds * fresh, met: fresh }]))

  it('a number stays a number: the same new cards whatever is due', () => {
    for (const s of [DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, minutesPerDay: 0 }]) {
      const room = roomFor(s, days(20, 80, 5, 14), TODAY)
      expect(room).toBeNull()
      expect(mostNew(s)).toBe(15)
      for (const due of [0, 40, 400]) expect(newToday(s, due, room)).toBe(15)
    }
  })

  it('at the usual speed, new cards fit in beside the reviews, and there is always one', () => {
    const table = {
      5: { room: 19, due: { 0: 5, 4: 5, 7: 4, 10: 3, 13: 2, 14: 1, 28: 1 }, full: 29 },
      10: { room: 38, due: { 0: 7, 17: 7, 20: 6, 23: 5, 26: 4, 29: 3, 32: 2, 33: 1, 57: 1 }, full: 58 },
      20: { room: 75, due: { 0: 12, 39: 12, 45: 10, 60: 5, 72: 1, 112: 1 }, full: 113 },
      30: { room: 113, due: { 0: 16, 65: 16, 68: 15, 80: 11, 100: 4, 110: 1, 169: 1 }, full: 170 },
    }
    for (const [minutes, { room, due, full }] of Object.entries(table)) {
      const s = chose(+minutes)
      expect(roomFor(s, none, TODAY)).toBe(room)
      expect(Object.fromEntries(Object.keys(due).map((d) => [d, newToday(s, +d, room)]))).toEqual(due)
      expect(fullDayGoal(full - 1, room)).toBeNull()
      expect(fullDayGoal(full, room)).toBe(room - 3) // and one new card
      expect(newToday(s, full, room)).toBe(1)
    }
  })

  it('goes by his own speed once there are 50 reviews’ worth, a new card counting as three', () => {
    expect(roomFor(chose(10), days(1, 7, 7, 25), TODAY)).toBe(38) // 21 so far: too few to tell
    expect(roomFor(chose(10), days(5, 20, 3, 10), TODAY)).toBe(60)
    expect(roomFor(chose(10), days(5, 20, 3, 25), TODAY)).toBe(24)
    // Never absurd, and answers without a time say nothing.
    expect(roomFor(chose(10), days(5, 20, 3, 60), TODAY)).toBe(20)
    expect(roomFor(chose(10), days(5, 20, 3, 2), TODAY)).toBe(75)
    expect(roomFor(chose(10), days(5, 20, 3, 0), TODAY)).toBe(38)
  })

  it('a full day goes by the speed of his reviews alone: new cards make them look quicker than they are', () => {
    // 10 seconds for a review, 15 for a new card with its steps (its first look isn't logged).
    const days = (n: number): Activity => new Map(Array.from({ length: n }, (_, i) => [day(59 - i), { reviews: 25, cards: 20, phrases: 20, fresh: 10, ms: 250_000, freshMs: 150_000, met: 5 }]))
    expect(roomFor(chose(10), days(14), TODAY)).toBe(75)
    expect(roomFor(chose(10), days(14), TODAY, true)).toBe(60)
    // Too few reviews to tell: as on any day.
    expect(roomFor(chose(10), days(4), TODAY, true)).toBe(75)
    expect(roomFor(DEFAULT_SETTINGS, days(14), TODAY, true)).toBeNull()
  })

  it('looks at the last 14 days he studied, never at today', () => {
    const before = days(14, 20, 3, 10)
    const heavy = { reviews: 900, cards: 900, phrases: 900, fresh: 0, ms: 900 * 30_000, freshMs: 0, met: 0 }
    for (const d of [new Map([[day(10), heavy], ...before]), new Map([...before, [TODAY, heavy]])]) expect(roomFor(chose(10), d, TODAY)).toBe(60)
  })

  it('an amount that isn’t a choice (another app version) goes with the one below it', () => {
    expect([1, 5, 12, 25, 240].map((m) => choiceOf(m).minutes)).toEqual([5, 5, 10, 20, 30])
    expect(CHOICES.map((c) => mostNew(chose(c.minutes)))).toEqual([5, 7, 12, 16])
  })
})

describe('a day with minutes', () => {
  // 200 phrases he hears and says, the Say card 15 places later, as in the real decks.
  const big: Deck = { ...deck, sayDelay: 15, notes: Array.from({ length: 200 }, (_, i) => ({ ...deck.notes[1], id: `p${i}`, pos: i })) }
  let n = 0
  const answer = (cardId: string, time: number, rating: Rating = 3): StudyEvent => ({ id: `e${++n}`, cardId, kind: 'review', rating, at: time, durationMs: 12_000, deviceId: 'd' })
  const look = (events: StudyEvent[], s: Settings, now: number, mode?: StudyMode, doAll?: boolean, deck = big) => {
    const states = computeStates(deck, events, s, now)
    return { states, queue: buildQueue(deck, states, events, s, now, mode, { sessionStart: now, doAll }), forecast: tomorrowsQueue(deck, events, s, now).queue.counts }
  }
  /** Study like the app: each card in the queue once, until nothing is left. */
  const study = (events: StudyEvent[], s: Settings, d: number, onAnswer?: (events: StudyEvent[], now: number) => void, deck = big) => {
    let log = events
    let now = at(d, 9)
    for (let i = 0; i < 400; i++) {
      const card = look(log, s, now, undefined, undefined, deck).queue.cards.find((c) => c.phase === 'review' || c.phase === 'new' || c.due! <= now)
      if (!card) break
      log = [...log, answer(card.card.id, now, i % 8 === 7 ? 1 : 3)]
      now += 12_000
      onAnswer?.(log, now)
      if (i % 5 === 4) now += 10 * 60_000 // a pause: what he has just met comes back
    }
    return log
  }
  const total = (events: StudyEvent[], s: Settings, now: number, deck = big) => {
    const { states, queue } = look(events, s, now, undefined, undefined, deck)
    return queue.counts.new + [...states.values()].filter((x) => x.card.kind !== 'scene' && x.introducedAt !== null && x.introducedAt >= day(new Date(now - 4 * 3600_000).getDate())).length
  }
  afterEach(() => liftedDay.set(null))

  /** The cards he met on that day, in order. */
  const met = (events: StudyEvent[], s: Settings, d: number) =>
    [...look(events, s, at(d, 23)).states.values()].flatMap((c) => (c.introducedAt && c.introducedAt >= day(d) && c.introducedAt < day(d + 1) ? [c] : [])).sort((a, b) => a.introducedAt! - b.introducedAt!).map((c) => c.card.id)

  it('a new person starts with seven different phrases, and says them from the next day on', () => {
    const s = chose(10)
    const { queue } = look([], s, at(1, 9))
    expect(queue.cards.map((c) => c.card.id)).toEqual(Array.from({ length: 7 }, (_, i) => `p${i}:listen`))
    expect(met(study(study([], s, 1), s, 2), s, 2).slice(0, 4)).toEqual(['p7:listen', 'p0:say', 'p8:listen', 'p1:say'])
  })

  it('with a number, saying it stays 15 phrases behind', () => {
    const s = { ...DEFAULT_SETTINGS, newPerDay: 7 }
    let log: StudyEvent[] = []
    for (const d of [1, 2, 3]) log = study(log, s, d)
    expect(met(log, s, 2).every((id) => id.endsWith(':listen'))).toBe(true)
    expect(met(log, s, 3).slice(0, 4)).toEqual(['p14:listen', 'p15:listen', 'p0:say', 'p16:listen'])
  })

  it('a new order of the deck (a release, other topics) doesn’t put off saying what he has begun', () => {
    for (const s of [chose(10), { ...DEFAULT_SETTINGS, newPerDay: 7 }]) {
      let log: StudyEvent[] = []
      for (const d of [1, 2, 3]) log = study(log, s, d)
      const heard = met(log, s, 1).concat(met(log, s, 2), met(log, s, 3)).filter((id) => id.endsWith(':listen'))
      const open = heard.map((id) => id.replace('listen', 'say')).filter((id) => !log.some((e) => e.cardId === id))
      expect(open.length).toBeGreaterThan(5)
      // What he knows now stands far back, behind 150 phrases he has never seen.
      const moved: Deck = { ...big, notes: big.notes.map((n) => ({ ...n, pos: (n.pos + 150) % 200 })) }
      const later = [4, 5, 6, 7].reduce((events, d) => study(events, s, d, undefined, moved), log)
      const said = [4, 5, 6, 7].flatMap((d) => met(later, s, d)).filter((id) => open.includes(id))
      // Oldest first, and soon: seven new cards a day, some of them new phrases.
      expect(said).toEqual(open.slice(0, said.length))
      expect(said.length).toBeGreaterThan(5)
    }
  })

  it('the number of new cards never changes during a day, and “tomorrow” says what comes', () => {
    const s = chose(5)
    // Every third phrase with a scene, which comes back only on days its phrase isn’t studied.
    const scenes: Deck = { ...big, notes: big.notes.map((x, i) => (i % 3 ? x : { ...x, scene: 'You’re thirsty.', practice: { scene: i + 15.6 } })) }
    let events: StudyEvent[] = []
    const seen = new Set<number>()
    for (let d = 1; d <= 25; d++) {
      const fixed = total(events, s, at(d, 9), scenes)
      seen.add(fixed)
      events = study(events, s, d, (log, now) => expect(total(log, s, now, scenes), `day ${d}`).toBe(fixed), scenes)
      const { forecast } = look(events, s, at(d, 23), undefined, undefined, scenes)
      const tomorrow = look(events, s, at(d + 1, 9), undefined, undefined, scenes).queue
      expect(forecast, `after day ${d}`).toEqual(tomorrow.counts)
    }
    expect(seen.size).toBeGreaterThan(1) // it does follow the reviews
    expect(events.filter((e) => e.cardId.endsWith(':scene')).length).toBeGreaterThan(20)
  }, 30_000) // many days of queues; a busy computer needs longer than 5 seconds

  describe('a full day', () => {
    // 80 cards learned over ten days, then a month away.
    const learned = Array.from({ length: 80 }, (_, i) => [0, 10].map((m) => answer(`p${i}:listen`, at(1 + Math.floor(i / 8), 9, m, i % 8)))).flat().sort((a, b) => a.at - b.at)
    const back = at(40, 9)

    it('asks for as many reviews as fit, and one new card', () => {
      // 12 s an answer: his own speed on those days, not the usual one.
      const s = chose(10)
      const { queue } = look(learned.map((e) => ({ ...e, durationMs: 0 })), s, back)
      expect(queue.catchUp).toEqual({ goal: 35, all: 80 })
      expect(queue.counts).toEqual({ new: 1, learning: 0, review: 35, practice: 0 })
    })

    it('goes by how long his reviews take, not his quick first answers', () => {
      const quick = learned.map((e) => ({ ...e, durationMs: 3000 }))
      const reviews = Array.from({ length: 60 }, (_, i) => ({ ...answer(`p${i}:listen`, at(20, 9, i)), durationMs: 15_000 }))
      const { queue } = look([...quick, ...reviews], chose(10), at(120, 9))
      expect(queue.catchUp).toEqual({ goal: 37, all: 80 })
      expect(queue.counts).toMatchObject({ new: 1, review: 37 })
    })

    it('“Do all” brings all of it, and still one new card', () => {
      const { queue } = look(learned.map((e) => ({ ...e, durationMs: 0 })), chose(10), back, 'normal', true)
      expect(queue.catchUp).toEqual({ goal: null, all: 80 })
      expect(queue.counts).toMatchObject({ new: 1, review: 80 })
    })

    it('someone with a number has the catch-up day he always had', () => {
      for (const s of [DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, minutesPerDay: 0 }]) {
        const { queue } = look(learned, s, back)
        expect(queue.catchUp).toEqual({ goal: 60, all: 80 })
        expect(queue.counts).toMatchObject({ new: 0, review: 60 })
      }
    })
  })

  it('“Learn 5 more” brings five on top', () => {
    const s = chose(10)
    const log = study([], s, 1)
    expect(look(log, s, at(1, 20), 'extra').queue.counts.new).toBe(EXTRA_NEW_BATCH)
    expect(EXTRA_NEW_BATCH).toBe(5)
  })

  it('right after the first run, Today says what it costs', () => {
    const log = [answer('p0:listen', at(1, 9)), answer('p0:say', at(1, 9, 0, 20))]
    const says = CHOICES.map(({ minutes }) => {
      const s = chose(minutes)
      const now = at(1, 9, 0, 40)
      const t = todaySummary(big, computeStates(big, log, s, now), { events: log, unsynced: new Set(), version: 1, loaded: true }, s, now)
      return [phrases(t.work), t.minutes]
    })
    expect(says).toEqual([
      [4, 3],
      [6, 4],
      [11, 8],
      [15, 12],
    ])
  })
})
