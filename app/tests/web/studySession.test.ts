import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, NEW_PERSON, type Rating, type Settings, type StudyEvent } from '@shared/api'
import type { Deck, Note } from '@shared/content'
import { answersLeft } from '@web/lib/pace'
import { lookedBefore } from '@web/lib/firstLooks'
import { buildQueue, computeStates, type CardState, type StudyMode } from '@web/lib/scheduler'
import { settingsStore } from '@web/lib/settings'
import {
  addStep,
  advance,
  answerTime,
  changedElsewhere,
  checkShown,
  checkWaiting,
  dropStep,
  endLook,
  leaveSession,
  looksLeft,
  metToday,
  nextStep,
  openSession,
  pauseClock,
  ratingOf,
  resetStudySession,
  resumeClock,
  showNext,
  studySession,
  undoLook,
  type Moment,
} from '@web/lib/studySession'
import { deck as base, dialogue } from './fixtures/deck'

const SEC = 1000
const MIN = 60 * SEC
const DAY = 86_400_000
const at = (day: number, h: number, m = 0) => new Date(2026, 0, day, h, m).getTime()
const NOW = at(10, 12)

/** A deck of `n` plain phrases p0, p1 …, each with a listen and a say card. */
const phrases = (n: number, dir: Note['dir'] = 'LS'): Deck => ({
  ...base,
  sayDelay: 1000,
  notes: Array.from({ length: n }, (_, i) => ({ ...base.notes[0], id: `p${i}`, pos: i, dir, practice: undefined })),
})

let seq = 0
const review = (cardId: string, time: number, rating: Rating = 3): StudyEvent => ({
  id: `s${String(++seq).padStart(4, '0')}`,
  cardId,
  kind: 'review',
  rating,
  at: time,
  deviceId: 'd1',
})
/** Learned ten days ago; due again by now. */
const known = (cardId: string) => [review(cardId, NOW - 10 * DAY), review(cardId, NOW - 10 * DAY + 10 * MIN)]

const settings = { ...DEFAULT_SETTINGS, newPerDay: 15, practicePerDay: 0 }

/** The study screen without the screen: the real queue and the real session, `SEC` by `SEC`. */
function learner(deck: Deck, events: StudyEvent[] = [], mode: StudyMode = 'normal', set: Settings = settings) {
  const log = [...events]
  const getNote = (id: string) => deck.notes.find((n) => n.id === id)
  const now = () => {
    const s = studySession.get()!
    const states = computeStates(deck, log, set, Date.now())
    return { states, queue: buildQueue(deck, states, log, set, s.clock, mode, { sessionStart: s.startedAt }) }
  }
  const pick = (): void => {
    const { states, queue } = now()
    if (studySession.get()!.shown === undefined) showNext(queue.cards, log, states, getNote)
    if (studySession.get()!.shown === undefined) pick() // a new day began: again, with its queue
  }
  return {
    log,
    open: () => (openSession(mode), pick()),
    shown: () => studySession.get()?.shown,
    left: () => answersLeft(now().queue.cards),
    looks: () => looksLeft(now().queue.cards, { states: now().states, getNote, met: metToday() }),
    /** Next on a first look, or an answer. */
    go(rating: Rating = 3, ms = 5 * SEC) {
      vi.advanceTimersByTime(ms)
      const { state, look } = studySession.get()!.shown!
      if (look) endLook()
      else {
        const e = review(state.card.id, Date.now(), rating)
        log.push(e)
        addStep({ eventId: e.id, cardId: e.cardId, kind: 'review', rating, wasNew: state.phase === 'new', durationMs: ms })
        advance()
      }
      pick()
    },
    /** "Skip for today" on the card on screen. */
    skip() {
      const { state } = studySession.get()!.shown!
      const e: StudyEvent = { id: `s${String(++seq).padStart(4, '0')}`, cardId: state.card.id, kind: 'bury', at: Date.now(), deviceId: 'd1' }
      log.push(e)
      addStep({ eventId: e.id, cardId: e.cardId, kind: 'bury', wasNew: state.phase === 'new', durationMs: SEC })
      advance()
      pick()
    },
    undo() {
      const last = studySession.get()!.steps.at(-1)!
      if (last.kind === 'look') undoLook()
      else {
        log.splice(log.findIndex((e) => e.id === last.eventId), 1)
        dropStep()
        advance(last.cardId)
      }
      pick()
    },
    check: () => (checkWaiting(), pick()),
    /** The phone is locked for `ms` with the study screen open. */
    lock(ms: number) {
      pauseClock()
      vi.advanceTimersByTime(ms)
      resumeClock()
      checkShown(now().states)
      pick()
    },
  }
}

/** The session's answers, without its first looks. */
const answers = () => studySession.get()!.steps.filter((s) => s.kind === 'review')

/** Go through to the end, and say what was on screen: "?p1" a question, "p1" a first look. */
function screens(l: ReturnType<typeof learner>, rate: (cardId: string, i: number) => Rating = () => 3) {
  const out: string[] = []
  for (let i = 0; l.shown() && i < 500; i++) {
    const { state, look } = l.shown()!
    out.push(look ? state.card.noteId : `?${state.card.id}`)
    l.go(rate(state.card.id, i))
  }
  expect(l.shown()).toBeNull()
  return out
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  settingsStore.set({ value: settings, updatedAt: 0, dirty: false })
  resetStudySession()
})
afterEach(() => vi.useRealTimers())

describe('first looks', () => {
  it('a new phrase is shown before it’s asked, a few cards apart, never more than 3 looks in a row', () => {
    const l = learner(phrases(40))
    l.open()
    const seen = screens(l)
    const looks = seen.filter((s) => !s.startsWith('?'))
    expect(looks).toHaveLength(15)
    expect(new Set(looks).size).toBe(15)
    for (const p of looks) {
      const from = seen.indexOf(p)
      const to = seen.indexOf(`?${p}:listen`)
      // About 3 cards in between: 2 right at the start (no fourth look in a row) and at the end.
      expect(to - from - 1, p).toBeGreaterThanOrEqual(2)
      expect(to - from - 1, p).toBeLessThanOrEqual(4)
    }
    expect(seen.slice(0, 7)).toEqual(['p0', 'p1', 'p2', '?p0:listen', 'p3', '?p1:listen', '?p2:listen'])
    // No second round before every phrase has been asked once.
    expect(new Set(seen.slice(0, 30)).size).toBe(30)
    for (let i = 0; i + 3 < seen.length; i++) expect(seen.slice(i, i + 4).some((s) => s.startsWith('?'))).toBe(true)
  })

  it('who was shown a phrase is asked about it the same day, also when it becomes time to say others meanwhile', () => {
    const deck = phrases(120)
    const set = { ...settings, ...NEW_PERSON }
    settingsStore.set({ value: set, updatedAt: 0, dirty: false })
    let log: StudyEvent[] = []
    for (let day = 0; day < 6; day++) {
      vi.setSystemTime(NOW + day * DAY)
      const l = learner(deck, log, 'normal', set)
      l.open()
      const seen = screens(l, (_, i) => (i % 5 ? 3 : 1))
      const looks = seen.filter((s) => !s.startsWith('?'))
      expect(looks.length).toBeGreaterThan(0)
      for (const p of looks) expect(seen, `${p} on day ${day + 1}`).toContain(`?${p}:listen`)
      log = [...l.log]
    }
  })

  it('a line only he says, with no listening card, is shown first too', () => {
    const l = learner(phrases(6, 'S'))
    l.open()
    const seen = screens(l)
    for (let i = 0; i < 6; i++) expect(seen.indexOf(`p${i}`), `p${i}`).toBeGreaterThanOrEqual(0)
    for (let i = 0; i < 6; i++) expect(seen.indexOf(`p${i}`)).toBeLessThan(seen.indexOf(`?p${i}:say`))
  })

  it('between reviews, the question comes after three of them', () => {
    const deck = phrases(12)
    const events = Array.from({ length: 11 }, (_, i) => known(`p${i}:listen`)).flat()
    // p0–p10 are due; the say cards of p0… are new, and so is p11.
    const l = learner({ ...deck, notes: deck.notes.map((n) => ({ ...n, dir: 'L' as const })) }, events)
    l.open()
    const seen = screens(l)
    const look = seen.indexOf('p11')
    expect(seen.indexOf('?p11:listen') - look - 1).toBe(3)
  })

  it('a say card whose listen card he knows is asked straight away; a say-only phrase gets a look', () => {
    const knows = learner(phrases(1), known('p0:listen').map((e) => ({ ...e, at: e.at + 9 * DAY })))
    knows.open()
    expect(knows.shown()).toMatchObject({ look: false, state: { card: { id: 'p0:say' }, phase: 'new' } })

    resetStudySession()
    const sayOnly = learner(phrases(1, 'S'))
    sayOnly.open()
    expect(sayOnly.shown()).toMatchObject({ look: true, state: { card: { id: 'p0:say' } } })
    // Nothing else left: the question comes right after.
    sayOnly.go()
    expect(sayOnly.shown()).toMatchObject({ look: false, state: { card: { id: 'p0:say' } } })
  })

  it('a new conversation doesn’t jump ahead of the new phrases before it: they teach its words', () => {
    const notes = phrases(9).notes
    const l = learner({ ...base, sayDelay: 1000, notes: [...notes.slice(0, 7), { ...dialogue, pos: 7 }, ...notes.slice(7).map((n) => ({ ...n, pos: n.pos + 1 }))] })
    l.open()
    const seen = screens(l)
    const talk = seen.indexOf(`?${dialogue.id}:listen`)
    for (let i = 0; i < 7; i++) expect(seen.indexOf(`?p${i}:listen`), `p${i}`).toBeLessThan(talk)
    expect(talk).toBeLessThan(seen.lastIndexOf('?p0:listen')) // but it doesn't wait for the second round
  })

  it('conversations and practice cards have none', () => {
    const l = learner({ ...base, notes: [{ ...dialogue, pos: 0, practice: { turn: 1 } }] })
    l.open()
    expect(l.shown()).toMatchObject({ look: false, note: { id: dialogue.id } })
    expect(l.looks()).toBe(0)
  })

  it('isn’t repeated the same day, in another session or mode either', () => {
    const l = learner(phrases(1))
    l.open()
    l.go()
    expect(metToday().size).toBe(1)
    openSession('extra')
    expect(studySession.get()!.steps).toEqual([])
    const extra = learner(phrases(1), [], 'extra')
    extra.open()
    expect(extra.shown()?.look).toBe(false)
    // The next day it may come again.
    vi.setSystemTime(NOW + DAY)
    expect(metToday().size).toBe(0)
  })

  it('Undo steps back over Next: the look again, no answer touched; then the answer before it', () => {
    const l = learner(phrases(20))
    l.open()
    l.go()
    l.go()
    l.go()
    l.go() // the first question
    const [answer] = answers()
    expect(l.shown()).toMatchObject({ look: true, note: { id: 'p3' } })
    l.go() // too fast
    expect(l.shown()?.note.id).not.toBe('p3')
    l.undo()
    expect(l.shown()).toMatchObject({ look: true, note: { id: 'p3' } })
    expect(metToday().has('p3')).toBe(false)
    expect(l.log).toHaveLength(1)
    l.undo()
    expect(l.log).toEqual([])
    expect(l.shown()).toMatchObject({ look: false, state: { card: { id: answer.cardId } } })
  })

  it('skipping a new phrase, taken back, is still a first look; an answer taken back is its question', () => {
    const l = learner(phrases(20))
    l.open()
    l.skip()
    expect(l.shown()?.note.id).not.toBe('p0')
    l.undo()
    expect(l.shown()).toMatchObject({ look: true, note: { id: 'p0' } })
    for (let i = 0; i < 4; i++) l.go()
    const { cardId } = answers()[0]
    l.undo()
    expect(l.shown()).toMatchObject({ look: false, state: { card: { id: cardId } } })
  })

  it('three first looks whose questions he hid don’t stop the next one', () => {
    const deck = phrases(4)
    const states = computeStates(deck, [], settings, NOW)
    const m: Moment = {
      states,
      getNote: (id) => deck.notes.find((n) => n.id === id),
      met: new Map([['p0', NOW - 3], ['p1', NOW - 2], ['p2', NOW - 1]]),
      answers: [],
      now: NOW,
    }
    expect(nextStep([states.get('p3:listen')!], m)).toMatchObject({ look: true, card: { card: { noteId: 'p3' } } })
  })
})

describe('the end', () => {
  it('a card he just got right doesn’t come straight back: the session ends and says how many wait', () => {
    const l = learner(phrases(2, 'L'))
    l.open()
    expect(screens(l)).toEqual(['p0', 'p1', '?p0:listen', '?p1:listen'])
    expect(studySession.get()!.waiting.sort()).toEqual(['p0:listen', 'p1:listen'])
  })

  it('“Check them now” shows them anyway, once each', () => {
    const l = learner(phrases(2, 'L'))
    l.open()
    screens(l)
    l.check()
    expect(screens(l, (id) => (id === 'p1:listen' ? 1 : 3))).toEqual(['?p0:listen', '?p1:listen'])
    // The one he missed waits again; the whole session is in the summary.
    expect(studySession.get()!.waiting).toEqual(['p1:listen'])
    expect(answers()).toHaveLength(4)
  })

  it('with enough other cards in between, or after 3 minutes, it comes back by itself', () => {
    const three = learner(phrases(3, 'L'))
    three.open()
    expect(screens(three).slice(-3)).toEqual(['?p0:listen', '?p1:listen', '?p2:listen'])
    expect(studySession.get()!.waiting).toEqual([])

    resetStudySession()
    const slow = learner(phrases(2, 'L'))
    slow.open()
    slow.go()
    slow.go()
    slow.go()
    slow.go(3, 4 * MIN) // p1's question takes him four minutes: p0 may come back
    expect(slow.shown()).toMatchObject({ state: { card: { id: 'p0:listen' } } })
  })

  it('Start with nothing but waiting cards shows them', () => {
    const l = learner(phrases(1, 'L'), [review('p0:listen', NOW - 10 * SEC)])
    l.open()
    expect(l.shown()).toMatchObject({ look: false, state: { card: { id: 'p0:listen' } } })
  })
})

describe('“N left”', () => {
  it('goes down by one with every Got it, and first looks don’t count', () => {
    const l = learner(phrases(40), known('p0:listen'))
    l.open()
    expect(l.left()).toBe(1 + 15 * 2)
    const looks = l.looks()
    expect(looks).toBeGreaterThanOrEqual(14)
    let left = l.left()
    while (l.shown()) {
      const { look } = l.shown()!
      l.go()
      expect(l.left()).toBe(look ? left : left - 1)
      left = l.left()
    }
    expect(left).toBe(0)
    expect(l.looks()).toBe(0)
  })

  it('counts what each card still needs', () => {
    const deck = phrases(4)
    const events = [
      review('p0:listen', NOW - MIN, 1), // first step
      review('p1:listen', NOW - MIN), // last step
      ...known('p2:listen'), // a review
      ...known('p3:listen'),
      review('p3:listen', NOW - MIN, 1), // relearning
    ]
    const states = computeStates(deck, events, settings, NOW)
    const left = (id: string) => answersLeft([states.get(id)!])
    expect(['p0:listen', 'p1:listen', 'p2:listen', 'p3:listen', 'p0:say'].map(left)).toEqual([2, 1, 1, 1, 2])
    expect(answersLeft([{ card: { id: 'x:reply', noteId: 'x', kind: 'reply', order: 0 }, phase: 'new' } as CardState])).toBe(1)
  })
})

describe('the bar', () => {
  it('only moves forward, also after a Not yet; Undo takes back its step; full once nothing is left', () => {
    const l = learner(phrases(6))
    const bar = () => studySession.get()!.bar
    l.open()
    expect(bar()).toBe(0)
    let last = 0
    for (let i = 0; l.shown(); i++) {
      l.go(i % 3 === 2 ? 1 : 3)
      expect(bar()).toBeGreaterThanOrEqual(last)
      if (i === 5) {
        const now = bar()
        l.undo()
        expect(bar()).toBe(last)
        l.go(1)
        expect(bar()).toBeLessThanOrEqual(now)
      }
      last = bar()
      if (l.shown()) expect(last).toBeLessThan(1)
      else if (studySession.get()!.waiting.length) {
        expect(last).toBeLessThan(1) // "almost done"
        l.check()
      }
    }
    expect(last).toBe(1)
  })
})

describe('leaving and coming back', () => {
  it('keeps the card, the steps and Undo; the time away isn’t answer time', () => {
    const l = learner(phrases(20))
    l.open()
    for (let i = 0; i < 6; i++) l.go()
    const before = studySession.get()!
    vi.advanceTimersByTime(4 * SEC)
    leaveSession()
    vi.advanceTimersByTime(20 * MIN)
    l.open()
    const after = studySession.get()!
    expect(after.shown).toBe(before.shown)
    expect(after.steps).toEqual(before.steps)
    vi.advanceTimersByTime(2 * SEC)
    expect(answerTime(after, Date.now())).toBe(6 * SEC)

    l.undo()
    expect(l.shown()).toMatchObject({ state: { card: { id: before.steps.at(-1)!.cardId } } })
    expect(studySession.get()!.awayMs).toBe(0)
  })

  it('ends with the end screen left, another mode, or the next study day', () => {
    openSession('normal')
    const first = studySession.get()!
    vi.advanceTimersByTime(MIN)
    leaveSession()
    openSession('normal')
    expect(studySession.get()!.startedAt).toBe(first.startedAt)
    openSession('extra')
    expect(studySession.get()).toMatchObject({ mode: 'extra', startedAt: Date.now() })
    leaveSession()
    vi.setSystemTime(at(11, 3, 59))
    openSession('extra')
    expect(studySession.get()!.startedAt).toBeLessThan(at(10, 13))
    leaveSession()
    vi.setSystemTime(at(11, 4, 1))
    openSession('extra')
    expect(studySession.get()!.startedAt).toBe(at(11, 4, 1))

    showNext([], [], new Map(), () => undefined)
    expect(studySession.get()!.shown).toBeNull()
    leaveSession()
    expect(studySession.get()).toBeNull()
  })

  it('a phrase whose question he never got to is remembered as seen once, unless the look is taken back', () => {
    const kept = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) })
    try {
      const l = learner(phrases(5))
      l.open()
      const first = studySession.get()!.shown!.note.id
      expect(lookedBefore(first)).toBe(false)
      l.go()
      expect(lookedBefore(first)).toBe(true)
      undoLook()
      expect(lookedBefore(first)).toBe(false)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('a locked phone stops the clock, and in the morning a new day starts, screen still open', () => {
    vi.setSystemTime(at(10, 23))
    const l = learner(phrases(20))
    l.open()
    for (let i = 0; i < 5; i++) l.go()
    const evening = studySession.get()!
    expect(evening.steps.map((s) => s.kind)).toEqual(['look', 'look', 'look', 'review', 'look'])

    vi.advanceTimersByTime(2 * SEC)
    l.lock(10 * MIN)
    expect(studySession.get()!.shown).toBe(evening.shown)
    vi.advanceTimersByTime(3 * SEC)
    expect(answerTime(studySession.get()!, Date.now())).toBe(5 * SEC)

    l.lock(9 * 60 * MIN)
    expect(studySession.get()).toMatchObject({ mode: 'normal', startedAt: Date.now(), steps: [] })
    // Last night's answer is a review now; what he only looked at gets a new first look.
    expect(l.shown()).toMatchObject({ look: false, state: { card: { id: 'p0:listen' } } })
    l.go()
    expect(l.shown()).toMatchObject({ look: true, note: { id: 'p1' } })
  })

  it('an end screen left open overnight makes way for the new day too', () => {
    vi.setSystemTime(at(10, 23))
    const l = learner(phrases(20, 'L')) // 15 new today, the rest tomorrow
    l.open()
    screens(l)
    l.lock(10 * MIN)
    expect(l.shown()).toBeNull()
    l.lock(9 * 60 * MIN)
    expect(studySession.get()).toMatchObject({ startedAt: Date.now(), steps: [], waiting: [] })
    expect(l.shown()).toMatchObject({ look: true, note: { id: 'p15' } })
  })

  it('without a break at 4am, the card on screen stays and the next one belongs to the new day', () => {
    vi.setSystemTime(at(11, 3, 59))
    const l = learner(phrases(20))
    l.open()
    const { shown } = studySession.get()!
    vi.advanceTimersByTime(2 * MIN)
    checkShown(computeStates(phrases(20), [], settings, Date.now()))
    expect(l.shown()).toBe(shown)
    l.go()
    expect(studySession.get()).toMatchObject({ startedAt: Date.now(), steps: [] })
  })

  it('from baat to jaa in the middle: the same card, as a woman says it', () => {
    const l = learner(phrases(20))
    l.open()
    const { shown } = studySession.get()!
    const states = computeStates(phrases(20), [], settings, Date.now())
    checkShown(states, shown!.learner)
    expect(l.shown()).toBe(shown)
    checkShown(states, 'woman')
    expect(studySession.get()).toMatchObject({ shown: undefined, pinned: shown!.state.card.id })
  })

  it('a card that changed while the phone was locked: the next one’s time starts when he’s back', () => {
    const l = learner(phrases(20))
    l.open()
    pauseClock()
    vi.advanceTimersByTime(5 * MIN)
    advance() // answered on another device; the sync came in before he was back
    showNext([...computeStates(phrases(20), [], settings, Date.now()).values()], [], new Map(), () => phrases(1).notes[0])
    vi.advanceTimersByTime(MIN)
    resumeClock()
    vi.advanceTimersByTime(4 * SEC)
    expect(answerTime(studySession.get()!, Date.now())).toBe(4 * SEC)
  })

  it('notices a card that was answered, hidden or reset meanwhile', () => {
    const deck = phrases(1)
    const state = (events: StudyEvent[]) => computeStates(deck, events, settings, NOW).get('p0:listen')!
    const [a, b] = known('p0:listen')
    const mark = (kind: StudyEvent['kind']): StudyEvent => ({ ...review('p0:listen', NOW - MIN), kind, rating: undefined })
    const shown = state([a, b])
    expect(changedElsewhere(shown, state([a, b]))).toBe(false)
    expect(changedElsewhere(shown, state([a, b, review('p0:listen', NOW - MIN)]))).toBe(true)
    for (const kind of ['forget', 'suspend', 'bury'] as const) expect(changedElsewhere(shown, state([a, b, mark(kind)])), kind).toBe(true)
    expect(changedElsewhere(shown, undefined)).toBe(true)
    // He picked a higher starting level with a new phrase on screen.
    expect(changedElsewhere(state([]), { ...state([]), skipped: true })).toBe(true)
  })
})

describe('“I know this one”', () => {
  const deck = phrases(2)
  const rated = (events: StudyEvent[], rating: Rating = 3, id = 'p0:say') => {
    const states = computeStates(deck, events, settings, NOW)
    return ratingOf(states.get(id)!, rating, states)
  }
  const heard = (rating: Rating) => review('p0:listen', NOW - 2 * DAY, rating)

  it('his first Got it on the Say side is an Easy, so it isn’t asked twice', () => {
    expect(rated([heard(4)])).toBe(4)
    const after = computeStates(deck, [heard(4), review('p0:say', NOW, rated([heard(4)]))], settings, NOW)
    expect(after.get('p0:say')!.phase).toBe('review')
  })

  it('only that one: not a Not yet, not after one, not a phrase he learned, nor one he has missed since', () => {
    expect(rated([heard(4)], 1)).toBe(1)
    expect(rated([heard(4), review('p0:say', NOW - MIN, 1)])).toBe(3)
    expect(rated([heard(3)])).toBe(3)
    expect(rated([heard(3), review('p0:listen', NOW - DAY, 4)])).toBe(3)
    expect(rated([heard(4), review('p0:listen', NOW - DAY, 1)])).toBe(3)
    expect(rated([heard(4)], 3, 'p1:listen')).toBe(3)
    expect(rated([])).toBe(3)
  })
})
