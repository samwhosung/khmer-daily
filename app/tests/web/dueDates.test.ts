import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, type Rating, type StudyEvent } from '@shared/api'
import type { Deck } from '@shared/content'
import { compareEvents } from '@web/lib/events'
import { computeStates } from '@web/lib/scheduler'
import { deck as fixture } from './fixtures/deck'
import { phone, Server } from './phones'

// When each answer brings its card back, to the minute. Due dates are stored nowhere: every phone works them out
// from all the answers since the first one, each time. So if a date in here changes, the cards of everybody who is
// learning move with the next update. The dates aren't right or wrong by themselves: they are what the code gave
// on 2026-12-24. If you want other ones, let only answers from a day in the future count the new way (as
// DAY_MOVE_FROM in day.ts does), and add rows. The old rows stay as they are.

type Row = [phone: 'A' | 'B', at: string, rating: Rating, due: string]
const NOT_YET = 1, HARD = 2, GOT_IT = 3, EASY = 4

/** Times in Cambodia. Two phones, both without a connection most of the time. */
const ANSWERS: Record<string, Row[]> = {
  // Learned, forgotten and learned again, half a year's break; around seven in the morning, and after midnight.
  'hello:listen': [
    ['A', '2026-11-02T09:00', GOT_IT, '2026-11-02T09:10'],
    ['A', '2026-11-02T09:10', GOT_IT, '2026-11-04T09:10'],
    ['A', '2026-11-05T06:55', HARD, '2026-11-11T06:55'],
    ['B', '2026-11-09T07:05', GOT_IT, '2026-11-28T07:05'],
    ['A', '2026-11-20T21:30', EASY, '2027-01-28T21:30'],
    ['B', '2026-12-23T22:00', NOT_YET, '2026-12-23T22:10'],
    ['B', '2026-12-23T22:12', GOT_IT, '2026-12-27T22:12'],
    ['A', '2026-12-27T06:50', GOT_IT, '2027-01-06T06:50'],
    ['B', '2027-01-05T07:20', GOT_IT, '2027-01-21T07:20'],
    ['A', '2027-07-01T12:00', GOT_IT, '2027-09-30T12:00'],
    ['B', '2027-08-30T03:30', NOT_YET, '2027-08-30T03:40'],
  ],
  // Easy from the start.
  'hello:say': [
    ['A', '2026-11-03T09:00', EASY, '2026-11-11T09:00'],
    ['B', '2026-11-14T20:00', HARD, '2026-12-14T20:00'],
    ['A', '2026-12-10T20:00', EASY, '2027-04-25T20:00'],
  ],
  // A hard one: every button on the first day's steps, and on those after a miss.
  'thanks:listen': [
    ['A', '2026-12-24T19:00', NOT_YET, '2026-12-24T19:01'],
    ['A', '2026-12-24T19:01', HARD, '2026-12-24T19:07'],
    ['A', '2026-12-24T19:07', NOT_YET, '2026-12-24T19:08'],
    ['A', '2026-12-24T19:08', GOT_IT, '2026-12-24T19:18'],
    ['A', '2026-12-24T19:18', GOT_IT, '2026-12-25T19:18'],
    ['B', '2026-12-26T08:00', NOT_YET, '2026-12-26T08:10'],
    ['B', '2026-12-26T08:10', NOT_YET, '2026-12-26T08:20'],
    ['B', '2026-12-26T08:20', HARD, '2026-12-26T08:35'],
    ['B', '2026-12-26T08:35', EASY, '2026-12-27T08:35'],
    ['A', '2026-12-29T08:00', HARD, '2026-12-30T08:00'],
  ],
  // Early in the morning, before DAY_MOVE_FROM in day.ts and after it. The first four dates are also those of the app
  // before that change: it was still in use when they were given.
  'thanks:say': [
    ['A', '2026-12-19T08:00', GOT_IT, '2026-12-19T08:10'],
    ['A', '2026-12-19T08:10', GOT_IT, '2026-12-21T08:10'],
    ['A', '2026-12-23T05:00', GOT_IT, '2027-01-04T05:00'],
    ['A', '2026-12-24T20:00', GOT_IT, '2027-01-14T20:00'],
    ['A', '2027-01-20T05:00', GOT_IT, '2027-04-29T05:00'],
    ['A', '2027-01-21T20:00', GOT_IT, '2027-04-25T20:00'],
  ],
  // A practice card: never twice on one day.
  'want-water:scene': [
    ['A', '2027-01-10T09:00', NOT_YET, '2027-01-11T09:00'],
    ['B', '2027-01-11T09:00', GOT_IT, '2027-01-13T09:00'],
    ['A', '2027-01-13T09:00', HARD, '2027-01-17T09:00'],
    ['B', '2027-01-16T09:00', EASY, '2027-01-28T09:00'],
    ['A', '2027-02-20T09:00', NOT_YET, '2027-02-22T09:00'],
    ['A', '2027-02-21T09:00', GOT_IT, '2027-02-24T09:00'],
  ],
}

const deck: Deck = {
  ...fixture,
  notes: fixture.notes.map((n) => (n.id === 'want-water' ? { ...n, scene: 'You’re thirsty.', practice: { scene: 7.7 } } : n)),
}
const HOUR = 3_600_000
const msOf = (time: string) => Date.parse(`${time}+07:00`)
const timeOf = (at: number | null) => at && new Date(at + 7 * HOUR).toISOString().slice(0, 16)
const dueOf = (cardId: string, events: StudyEvent[]) => timeOf(computeStates(deck, events, DEFAULT_SETTINGS, msOf('2028-01-01T00:00')).get(cardId)!.due)

/** What a phone was told, in the order it happened there. */
const givenOn = (name: 'A' | 'B') =>
  Object.entries(ANSWERS)
    .flatMap(([cardId, rows]) => rows.filter(([on]) => on === name).map(([, at, rating]) => ({ cardId, kind: 'review' as const, rating, at: msOf(at) })))
    .sort((a, b) => a.at - b.at)

describe('the same answers always give the same due dates', () => {
  it.each(Object.entries(ANSWERS))('%s, after every answer', (cardId, rows) => {
    const events = rows.map(([deviceId, at, rating], i): StudyEvent => ({ id: `e${i}`, cardId, kind: 'review', at: msOf(at), rating, deviceId }))
    expect(events.map((e, i) => [e.rating, dueOf(cardId, events.slice(0, i + 1))])).toEqual(rows.map(([, , rating, due]) => [rating, due]))
  })

  describe('on two phones that studied without a connection', () => {
    afterEach(() => vi.unstubAllGlobals())

    it.each([['A', 'B'], ['B', 'A']] as const)('%s sends its answers first, then %s', async (first, second) => {
      const server = new Server()
      const a = await phone(server)
      await a.auth.createAccount('Dara', { passkey: false })
      await a.sync.syncNow()
      const code = (await a.shownCode())!
      const b = await phone(server)
      await b.auth.signInWithCode(code)
      const phones = { A: a, B: b }
      for (const name of ['A', 'B'] as const) {
        phones[name].use()
        await phones[name].events.recordEvents(givenOn(name))
      }
      for (const name of [first, second, first]) {
        phones[name].use()
        await phones[name].sync.syncNow()
      }
      for (const { events } of [a, b]) {
        const log = events.eventLog.get()
        expect(log.unsynced.size).toBe(0)
        expect([...log.events].sort(compareEvents)).toEqual(log.events)
        for (const [cardId, rows] of Object.entries(ANSWERS)) expect([cardId, dueOf(cardId, log.events)]).toEqual([cardId, rows.at(-1)![3]])
      }
    })
  })
})
