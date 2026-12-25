// Streaks and catch-up days (lib/day.ts).
import { describe, expect, it } from 'vitest'
import type { StudyEvent } from '@shared/api'
import { activityOf, catchUpGoal, dayStart, LOOK_SECONDS, practiceMs, streakOf, usualDay, type Activity } from '@web/lib/day'

const s = { dayStartsAtHour: 4 }
const TODAY = 100
const day = (n: number) => new Date(2026, 0, n, 4).getTime()
const noon = (n: number) => new Date(2026, 0, n, 12).getTime()
const activity = (days: Iterable<number>, cards = 100): Activity => new Map([...days].map((d) => [day(d), { reviews: 2 * cards, cards, phrases: cards, fresh: 0, ms: 0, freshMs: 0, met: 0 }]))
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const without = (days: number[], ...off: number[]) => days.filter((d) => !off.includes(d))
const streak = (days: number[]) => streakOf(activity(days), s, noon(TODAY))

describe('streak', () => {
  it('counts the days studied, today only once he has answered', () => {
    expect(streak([])).toEqual({ current: 0, longest: 0, dayOff: false })
    expect(streak(range(91, 100))).toEqual({ current: 10, longest: 10, dayOff: false })
    expect(streak(range(91, 99))).toEqual({ current: 9, longest: 9, dayOff: false }) // today isn't missed yet
  })

  it('goes on over one missed day, which isn’t counted', () => {
    expect(streak(without(range(41, 100), 97))).toEqual({ current: 59, longest: 59, dayOff: true })
    // Yesterday missed, today not started: still alive.
    expect(streak(range(41, 98))).toEqual({ current: 58, longest: 58, dayOff: true })
    // A week later it's no longer worth mentioning.
    expect(streak(without(range(41, 100), 93)).dayOff).toBe(false)
    expect(streak(without(range(41, 100), 94)).dayOff).toBe(true)
  })

  it('allows one in any 7 days: a miss a week apart is fine, a second one sooner ends the run', () => {
    expect(streak(without(range(71, 100), 80, 87, 94)).current).toBe(27)
    // 88 and 94 share a week: the run is what came after the 88.
    expect(streak(without(range(71, 100), 88, 94))).toEqual({ current: 11, longest: 22, dayOff: true })
  })

  it('ends after two days in a row, and keeps the longest', () => {
    expect(streak(range(41, 97))).toEqual({ current: 0, longest: 57, dayOff: false })
    expect(streak([...range(41, 96), 100])).toEqual({ current: 1, longest: 56, dayOff: false })
  })

  it('agrees with the rule spelled out: the longest stretch with no two misses inside 7 days', () => {
    let seed = 11
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
    for (let round = 0; round < 200; round++) {
      const days = range(60, 100).filter(() => random() < 0.85)
      const has = new Set(days)
      const valid = (from: number, to: number) => {
        const misses = range(from, to).filter((d) => !has.has(d) && d !== TODAY)
        return misses.every((m, i) => i === 0 || m - misses[i - 1] >= 7)
      }
      const best = (to: number) => Math.max(0, ...range(60, to).filter((from) => has.has(from) && valid(from, to)).map((from) => range(from, to).filter((d) => has.has(d)).length))
      const got = streak(days)
      expect(got.current).toBe(best(TODAY))
      expect(got.longest).toBe(Math.max(0, ...days.map(best)))
    }
  })
})

describe('catching up', () => {
  it('counts a card once a day, however often it came back', () => {
    // 27:00 is 3 am: still the same day.
    const answers = [['a', 9], ['a', 10], ['b', 11], ['a', 27], ['a', 33]] as const
    const events = answers.map(([id, h], i): StudyEvent => ({ id: `${i}`, cardId: `${id}:say`, kind: 'review', rating: 3, at: new Date(2026, 0, 5, h).getTime(), durationMs: 1000, deviceId: 'd' }))
    expect([...activityOf(events, s, 'km')]).toEqual([
      [day(5), { reviews: 4, cards: 2, phrases: 2, fresh: 2, ms: 4000, freshMs: 4000, met: 2 }],
      [day(6), { reviews: 1, cards: 1, phrases: 1, fresh: 0, ms: 1000, freshMs: 0, met: 0 }],
    ])
  })

  it('the time of a day has the first look at each new phrase in it, once a phrase', () => {
    const answers = [['a:listen', 5], ['a:listen', 5], ['a:say', 6], ['a:reply', 7], ['dlg-x:listen', 6], ['b:listen', 6]] as const
    const events = answers.map(([cardId, d], i): StudyEvent => ({ id: `${i}`, cardId, kind: 'review', rating: 3, at: noon(d) + i, durationMs: 1000, deviceId: 'd' })).sort((x, y) => x.at - y.at)
    const days = activityOf(events, s, 'km')
    const look = LOOK_SECONDS * 1000
    expect([5, 6, 7].map((d) => practiceMs(days.get(day(d))))).toEqual([2000 + look, 3000 + look, 1000])
    expect(practiceMs(undefined)).toBe(0)
  })

  it('takes the median of the last 14 days with answers, before today, as the usual day', () => {
    expect(usualDay(new Map(), day(TODAY))).toBe(0)
    const days = activity(range(50, 99), 40)
    for (const d of range(90, 97)) days.set(day(d), { reviews: 240, cards: 120, phrases: 120, fresh: 0, ms: 0, freshMs: 0, met: 0 })
    days.set(day(TODAY), { reviews: 900, cards: 900, phrases: 900, fresh: 0, ms: 0, freshMs: 0, met: 0 }) // today never counts
    expect(usualDay(days, dayStart(noon(TODAY), s))).toBe(120)
    // Days off don't pull it down.
    expect(usualDay(activity(range(50, 80), 120), day(TODAY))).toBe(120)
  })

  it('needs more than 60 reviews and more than 1.5 usual days, and then asks for a little more than usual', () => {
    expect(catchUpGoal(210, 60)).toBe(75)
    expect(catchUpGoal(200, 120)).toBe(150)
    expect(catchUpGoal(180, 120)).toBeNull()
    expect(catchUpGoal(60, 10)).toBeNull()
    expect(catchUpGoal(61, 10)).toBe(60)
    expect(catchUpGoal(300, 0)).toBeNull() // no days to go by
  })
})
