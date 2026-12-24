// Whatever Today promises is what the end of the session reports (lib/work.ts): ten days of real sessions, played
// through in both courses, with misses, days off, more on top, and the app closed in the middle.
import { existsSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, NEW_PERSON, type Settings, type StudyEvent } from '@shared/api'
import type { Deck } from '@shared/content'
import { withoutAdult } from '@web/lib/adult'
import { compareEvents } from '@web/lib/events'
import { countByTheme, countKnown, knowledgeMap } from '@web/lib/knowledge'
import { liftedDay } from '@web/lib/lift'
import { planDeck } from '@web/lib/plan'
import { buildQueue, computeStates, dayStart, todaySummary, tomorrowsQueue, type StudyMode } from '@web/lib/scheduler'
import { settingsStore } from '@web/lib/settings'
import counts from '@web/lib/i18n/counts'
import { answersLeft } from '@web/lib/pace'
import { addStep, advance, checkWaiting, endLook, openSession, resetStudySession, showNext, studySession } from '@web/lib/studySession'
import { phrasesIn, total, workDone, workLeft } from '@web/lib/work'
import { deck as fixture } from './fixtures/deck'

const SEC = 1000
const at = (day: number, h: number, m = 0) => new Date(2026, 11, 24 + day, h, m).getTime()

/** The first phrases someone meets, with everything that hangs on them; without the built deck, made-up ones. */
function sample(file: string, topics: string[]): Deck {
  if (!existsSync(file)) return { ...fixture, sayDelay: 15, notes: Array.from({ length: 250 }, (_, i) => ({ ...fixture.notes[1], id: `p${i}`, pos: i, dir: i % 7 ? 'LS' : 'L' }) as Deck['notes'][number]) }
  const deck = planDeck(withoutAdult(JSON.parse(readFileSync(file, 'utf8')) as Deck), topics)
  const notes = [...deck.notes].sort((a, b) => a.pos - b.pos).slice(0, 250)
  return { ...deck, notes }
}

/** One person: the real queue, the real session, a phone with a clock. */
function person(deck: Deck, settings: Settings, missed: number) {
  let log: StudyEvent[] = []
  let n = 0
  let luck = 7
  const chance = () => (luck = (luck * 48271) % 2147483647) / 2147483647
  const notes = new Map(deck.notes.map((x) => [x.id, x]))
  const states = () => computeStates(deck, log, settings, Date.now())
  const summary = () => todaySummary(deck, states(), { events: log, unsynced: new Set(), version: n, loaded: true }, settings, Date.now())
  const pick = (mode: StudyMode) => {
    const s = studySession.get()!
    const now = states()
    showNext(buildQueue(deck, now, log, settings, s.clock, mode, { sessionStart: s.startedAt }).cards, log, now, (id) => notes.get(id))
  }
  const session = () => studySession.get()!
  return {
    summary,
    states,
    session,
    tomorrow: () => {
      const { queue, states } = tomorrowsQueue(deck, log, settings, Date.now())
      return workLeft(queue.cards, states)
    },
    /** Goes on until the end screen, or for `most` cards. The bar never goes back, and it isn't full before the end. */
    study(mode: StudyMode = 'normal', most = Infinity) {
      openSession(mode)
      if (session().shown === undefined) pick(mode)
      for (let i = 0; session().shown && i < most; i++) {
        const { shown, bar } = session()
        expect(bar).toBeLessThan(1)
        vi.advanceTimersByTime(6 * SEC)
        if (shown!.look) endLook()
        else {
          const e: StudyEvent = { id: `e${++n}`, cardId: shown!.state.card.id, kind: 'review', rating: chance() < missed ? 1 : 3, at: Date.now(), durationMs: 6 * SEC, deviceId: 'd' }
          log = [...log, e].sort(compareEvents)
          addStep({ eventId: e.id, cardId: e.cardId, kind: 'review', rating: e.rating, wasNew: shown!.state.phase === 'new', durationMs: 6 * SEC })
          advance()
        }
        pick(mode)
        expect(session().bar).toBeGreaterThanOrEqual(bar)
      }
    },
    /** "Learn 10 of these next", far down in the phrasebook. */
    lineUp(many: number) {
      const last = deck.notes.slice(-many).map((x) => `${x.id}:${x.dir.includes('L') ? 'listen' : 'say'}`)
      log = [...log, ...last.map((cardId): StudyEvent => ({ id: `e${++n}`, cardId, kind: 'prioritize', at: Date.now(), deviceId: 'd' }))].sort(compareEvents)
    },
    /** What the end screen says. */
    done: () => workDone(states(), dayStart(session().startedAt, settings)),
    /** "Check them now", as often as it takes. */
    finish(mode: StudyMode = 'normal') {
      for (let i = 0; session().waiting.length && i < 100; i++) {
        expect(session().bar).toBeLessThan(1)
        checkWaiting()
        pick(mode)
        this.study(mode)
      }
      expect(session().waiting).toEqual([])
      expect(session().bar).toBe(1)
    },
    /** Away from the end screen, and a look at Today. */
    leave() {
      studySession.set(null)
      vi.advanceTimersByTime(5 * SEC)
    },
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  resetStudySession()
})
afterEach(() => {
  liftedDay.set(null)
  vi.useRealTimers()
})

const people = {
  'someone new, 10 minutes a day': { ...DEFAULT_SETTINGS, ...NEW_PERSON },
  'someone new, 30 minutes a day': { ...DEFAULT_SETTINGS, ...NEW_PERSON, minutesPerDay: 30 },
  'someone from before, 15 new cards a day': { ...DEFAULT_SETTINGS, minutesPerDay: 0, newPerDay: 15 },
  'someone from before, 20 new cards a day': { ...DEFAULT_SETTINGS, minutesPerDay: 0, newPerDay: 20 },
}

describe.each([
  ['Khmer Daily', 'content/deck.json'],
  ['English Daily', 'content/deck-en.json'],
])('promise and result agree on every day: %s', (_, file) => {
  const deck = sample(file, [])

  it.each(Object.entries(people).filter((_, i) => file.endsWith('deck.json') || i % 2 === 0))('%s', (_, settings) => {
    settingsStore.set({ ...settingsStore.get(), value: settings })
    const p = person(deck, settings, 0.2)
    const sorts = new Set<string>()
    // Ten days, with a week off after the eighth.
    const days = [1, 2, 3, 4, 5, 6, 7, 8, 16, 17]
    let expected: ReturnType<typeof p.tomorrow> | null = null
    for (const [i, day] of days.entries()) {
      vi.setSystemTime(at(day, 8))
      if (day === 6) p.lineUp(10)
      const promise = p.summary()
      const where = `day ${day}`
      if (expected && days[i - 1] === day - 1 && day !== 6) expect(promise.work, `${where}: what yesterday’s end screen said`).toEqual(expected)
      expect(total(promise.work), where).toBeGreaterThan(0)
      for (const [sort, n] of Object.entries(promise.work)) if (n) sorts.add(sort)

      // On some days the app is closed in the middle: the end counts the whole day all the same.
      if (day % 4 === 3) {
        p.study('normal', 9)
        resetStudySession()
        vi.advanceTimersByTime(3 * 3600 * SEC)
      }
      p.study()
      expect(p.done(), where).toEqual(promise.work)

      // What still comes back: Later, and Today says as many. Or now.
      const waiting = phrasesIn(p.session().waiting.map((id) => ({ noteId: id.slice(0, id.lastIndexOf(':')) })))
      if (waiting && day % 2) {
        p.leave()
        expect(p.summary().onceMore, where).toBe(waiting)
        p.study()
        p.finish()
      } else {
        p.finish()
        expect(p.done(), where).toEqual(promise.work)
      }
      const before = p.done()
      p.leave()

      // After "finished" nothing is left on Today.
      const after = p.summary()
      expect([total(after.work), after.onceMore], where).toEqual([0, 0])

      // More on top: as many as the button says.
      if (day % 3 === 2 && !after.everything) {
        expect(after.extra, where).toBeGreaterThan(0)
        p.study('extra')
        // One he only reviewed today may be said for the first time now: still one phrase.
        const { new: met, say } = p.done()
        expect(met + say - before.new - before.say, where).toBe(after.extra)
        p.finish('extra')
        p.leave()
        expect(total(p.summary().work), where).toBe(0)
      }
      expected = p.tomorrow()
    }
    expect([...sorts]).toEqual(expect.arrayContaining(['new', 'say', 'review']))

    // One number for one word: Today, Phrases and Stats all count this.
    const known = knowledgeMap(deck, p.states(), settings)
    const all = countKnown(deck.notes, known)
    expect(all.started).toBe(new Set([...p.states().values()].filter((s) => s.introducedAt !== null && ['listen', 'say'].includes(s.card.kind)).map((s) => s.card.noteId)).size)
    expect([...countByTheme(deck, known).values()].reduce((sum, t) => sum + t.started, 0)).toBe(all.started)
  }, 120_000)
})

it('a phrase missed at its first question needs two more answers: Today never says that one is the last', () => {
  const settings = { ...DEFAULT_SETTINGS, minutesPerDay: 0, newPerDay: 1, practicePerDay: 0 }
  settingsStore.set({ ...settingsStore.get(), value: settings })
  vi.setSystemTime(at(1, 8))
  const p = person(fixture, settings, 1)
  p.study('normal', 2) // the first look, and Not yet
  expect(p.summary()).toMatchObject({ onceMore: 1, almost: true })
  expect(answersLeft(buildQueue(fixture, p.states(), [], settings, Date.now()).cards.filter((c) => c.phase === 'learning'))).toBe(2)
  for (const { onceMore } of [counts.en, counts.km]) expect(onceMore(1)).not.toMatch(/done|ចប់/)
})

it('a first look takes time too: the end’s minutes count it', () => {
  const settings = { ...DEFAULT_SETTINGS, minutesPerDay: 0, newPerDay: 1 }
  settingsStore.set({ ...settingsStore.get(), value: settings })
  vi.setSystemTime(at(1, 8))
  const p = person(fixture, settings, 0)
  p.study('normal', 1)
  expect(p.session().steps).toMatchObject([{ kind: 'look', durationMs: 6 * SEC }])
})
