// Practice cards (decisions/0009): reply, scene and your-turn cards on existing notes.
import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Rating, type Settings, type StudyEvent } from '@shared/api'
import { cardId, deckCards, parseCardId, practicePrereqs, type Deck, type Note } from '@shared/content'
import { compareEvents } from '@web/lib/events'
import { countKnown, knowledgeMap } from '@web/lib/knowledge'
import { skipCount } from '@web/lib/level'
import { buildReports } from '@web/lib/report'
import {
  buildQueue,
  computeStates,
  computeStats,
  MAX_NEW_TURNS,
  tomorrowsQueue,
  type CardState,
  type StudyMode,
} from '@web/lib/scheduler'
import { pickPractice, turnIsDue, type PracticeCandidate, type PracticePlan } from '@web/lib/practice'
import { otherAnswers, otherWays } from '@web/components/study/OtherWays'
import { deck as base, dialogue } from './fixtures/deck'

const at = (day: number, h: number, m = 0) => new Date(2026, 0, day, h, m).getTime()
const MIN = 60_000

let seq = 0
const review = (id: string, time: number, rating: Rating = 3): StudyEvent => ({
  id: `p${String(++seq).padStart(4, '0')}`,
  cardId: id,
  kind: 'review',
  rating,
  at: time,
  deviceId: 'd1',
})
/**
 * Learned: Good, Good 10 minutes later (the phrase cards' learning steps), then Good again
 * when due two days later, so the next review is about two weeks out and days 4-12 are quiet.
 */
const graduate = (id: string, t: number) => [review(id, t), review(id, t + 10 * MIN), review(id, t + 2 * 86_400_000)]

const turnDialogue = (id: string, pos: number): Note => ({ ...dialogue, id, pos, practice: { turn: pos + 0.3 } })

/**
 * The fixture deck with practice cards: massage-good (L) has a reply card whose reply is the
 * phrase so-comfy; want-water and softer have scene cards; three dialogues have turn cards.
 */
const deck: Deck = {
  ...base,
  themes: [...base.themes, { id: 'talk', label: 'Conversations', emoji: '💬' }],
  notes: [
    ...base.notes.map((n): Note => {
      if (n.id === 'massage-good') return { ...n, reply: { ...n.reply!, noteId: 'so-comfy', audioSlow: 'r-slow.mp3' }, practice: { reply: 5.6 } }
      if (n.id === 'want-water') return { ...n, scene: 'The noodle lady brings your bowl. You’re thirsty.', practice: { scene: 7.7 } }
      if (n.id === 'softer') return { ...n, scene: 'She is pressing so hard it hurts.', also: ['so-comfy'], practice: { scene: 8.7 } }
      return n
    }),
    turnDialogue('dlg-a', 10),
    turnDialogue('dlg-b', 11),
    turnDialogue('dlg-c', 12),
  ],
}

const settings = (patch: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, newPerDay: 50, ...patch })

function run(events: StudyEvent[], now: number, s = settings(), mode: StudyMode = 'normal', d = deck) {
  const sorted = [...events].sort(compareEvents)
  const states = computeStates(d, sorted, s, now)
  return { states, queue: buildQueue(d, states, sorted, s, now, mode, { sessionStart: now }) }
}
const practiceIn = (cards: CardState[]) => cards.filter((c) => ['reply', 'scene', 'turn'].includes(c.card.kind)).map((c) => c.card.id)

/** Everything a practice card here builds on, learned on day 1 (introduced then; last answered on day 3). */
const learnedDay1 = [
  ...graduate('massage-good:listen', at(1, 9)),
  ...graduate('so-comfy:listen', at(1, 9, 1)),
  ...graduate('so-comfy:say', at(1, 9, 2)),
  ...graduate('want-water:listen', at(1, 9, 3)),
  ...graduate('want-water:say', at(1, 9, 4)),
  ...graduate('softer:listen', at(1, 9, 5)),
  ...graduate('softer:say', at(1, 9, 6)),
  ...['dlg-a', 'dlg-b', 'dlg-c'].flatMap((id, i) => graduate(`${id}:listen`, at(1, 10, i))),
  review('thanks:listen', at(2, 9)), // a third day of study: practice waits for that
]

describe('practice cards in the deck', () => {
  it('come from note.practice with their exported order; listen and say are unchanged', () => {
    const cards = deckCards(deck)
    expect(cards.filter((c) => c.kind === 'reply').map((c) => [c.id, c.order])).toEqual([['massage-good:reply', 5.6]])
    expect(cards.filter((c) => c.kind === 'scene').map((c) => c.id)).toEqual(['want-water:scene', 'softer:scene'])
    expect(cards.filter((c) => c.kind === 'turn').map((c) => c.id)).toEqual(['dlg-a:turn', 'dlg-b:turn', 'dlg-c:turn'])
    expect(deckCards(base).length).toBe(cards.filter((c) => c.kind === 'listen' || c.kind === 'say').length - 3)
  })

  it('build on the right cards: a reply on the note heard and the reply’s own phrase; a scene on the say card', () => {
    const get = (id: string) => deck.notes.find((n) => n.id === id)
    expect(practicePrereqs(get('massage-good')!, 'reply', get)).toEqual(['massage-good:listen', 'so-comfy:say'])
    expect(practicePrereqs(get('want-water')!, 'scene', get)).toEqual(['want-water:say'])
    const linked: Note = { ...dialogue, lines: dialogue.lines!.map((l) => (l.who === 'you' ? { ...l, you: true, noteId: 'water' } : l)) }
    expect(practicePrereqs(linked, 'turn', get)).toEqual(['dlg-water:listen', 'water:say'])
  })
})

describe('practice queue', () => {
  it('waits until what it builds on has settled for 3 study days', () => {
    const firstTwo = learnedDay1.filter((e) => e.at < at(2, 0))
    expect(practiceIn(run(firstTwo, at(2, 9)).queue.cards)).toEqual([])
    expect(practiceIn(run(firstTwo, at(3, 9)).queue.cards)).toEqual([])
    const day4 = run(learnedDay1, at(4, 9))
    expect(practiceIn(day4.queue.cards)).toEqual(expect.arrayContaining(['massage-good:reply', 'want-water:scene']))
  })

  it('has its own daily limit, separate from new phrases', () => {
    const s = settings({ practicePerDay: 2, newPerDay: 3 })
    const { queue } = run(learnedDay1, at(9, 9), s)
    expect(queue.counts.practice).toBe(2)
    expect(queue.counts.new).toBe(3)
    // Two answered today leave none for the rest of the day; new phrases are untouched.
    const answered = practiceIn(queue.cards).map((id) => review(id, at(9, 9, 30)))
    const later = run([...learnedDay1, ...answered], at(9, 12), s)
    expect(later.queue.counts.practice).toBe(0)
  })

  it('brings none of a topic he didn’t pick, not even for a phrase he knows, unless he lined it up', () => {
    const topical: Deck = { ...deck, notes: deck.notes.map((n) => (['softer', 'massage-good', 'dlg-a'].includes(n.id) ? { ...n, topic: 'massage' } : n)) }
    const fresh = (topics?: string[], events = learnedDay1, mode: StudyMode = 'normal') => practiceIn(run(events, at(9, 9), settings({ practicePerDay: 10, topics }), mode, topical).queue.cards)
    const isMassage = (id: string) => /^(softer|massage-good|dlg-a):/.test(id)
    for (const mode of ['normal', 'practice'] as const) {
      expect(fresh(['school'], learnedDay1, mode).filter(isMassage)).toEqual([])
      expect(fresh(['school'], learnedDay1, mode)).toContain('want-water:scene')
      expect(fresh([], learnedDay1, mode).filter(isMassage)).toEqual([])
      expect(fresh(['massage'], learnedDay1, mode).filter(isMassage).length).toBeGreaterThan(0)
      // Never asked: as it always was.
      expect(fresh(undefined, learnedDay1, mode).filter(isMassage).length).toBeGreaterThan(0)
    }
    const lined: StudyEvent = { ...review('softer:scene', at(8, 9)), kind: 'prioritize', rating: undefined }
    expect(fresh([], [...learnedDay1, lined])).toContain('softer:scene')
    // One he has already started keeps coming back.
    const started = [...learnedDay1, review('softer:scene', at(5, 9))]
    const none = settings({ topics: [] })
    const due = new Date(run(started, at(20, 9), none, 'normal', topical).states.get('softer:scene')!.due!).getDate()
    expect(practiceIn(run(started, at(due, 12), none, 'normal', topical).queue.cards)).toContain('softer:scene')
  })

  it('is off at 0, absent from extra mode, and a batch in practice mode', () => {
    expect(run(learnedDay1, at(9, 9), settings({ practicePerDay: 0 })).queue.counts.practice).toBe(0)
    expect(run(learnedDay1, at(9, 9), settings(), 'extra').queue.counts.practice).toBe(0)
    const practice = run(learnedDay1, at(9, 9), settings({ practicePerDay: 0 }), 'practice')
    expect(practice.queue.counts.practice).toBeGreaterThan(0)
    expect(practice.queue.cards.every((c) => ['reply', 'scene', 'turn'].includes(c.card.kind))).toBe(true)
  })

  it('never introduces one on a day its note or its reply’s phrase is studied', () => {
    // so-comfy:say lapses on day 8, so it's relearning and due: the reply card (whose answer it is) waits.
    const events = [...learnedDay1, review('so-comfy:say', at(8, 9), 1)]
    expect(practiceIn(run(events, at(8, 9, 5)).queue.cards)).not.toContain('massage-good:reply')
    // Answered today counts too.
    const today = [...learnedDay1, review('massage-good:listen', at(9, 8))]
    expect(practiceIn(run(today, at(9, 9)).queue.cards)).not.toContain('massage-good:reply')
  })

  it('waits until he has studied on three days, whatever his level says he knows', () => {
    const leveled = { ...deck, levels: [{ level: 1, pos: 9 }] }
    const s = settings({ levels: { km: 1 } })
    const day = (d: number) => review('thanks-much:listen', at(d, 9))
    const count = (events: StudyEvent[], mode: StudyMode = 'normal') => run(events, at(9, 10), s, mode, leveled).queue.counts.practice
    expect(count([])).toBe(0)
    expect(count([day(5), day(7), day(9)])).toBe(0) // today is only the third
    expect(count([day(5), day(7), day(9)], 'practice')).toBe(0)
    expect(count([day(5), day(7), day(8)])).toBeGreaterThan(0)
  })

  it('waits while a prerequisite is relearning a lapse', () => {
    const events = [...learnedDay1, review('want-water:say', at(6, 9), 1)]
    expect(practiceIn(run(events, at(7, 9)).queue.cards)).not.toContain('want-water:scene')
  })

  it('lets a phrase he knew all along rest until it has come back itself, unless he lines its card up', () => {
    // "I know this one", and the day after Got it on its Say side: both an Easy.
    const knew = [
      ...learnedDay1.filter((e) => !e.cardId.startsWith('want-water:')),
      review('want-water:listen', at(1, 9, 3), 4),
      review('want-water:say', at(2, 9, 3), 4),
    ]
    const all = settings({ practicePerDay: 10 })
    const on = (day: number, events = knew) => practiceIn(run(events, at(day, 9), all).queue.cards)
    expect(on(6)).toContain('softer:scene')
    expect(on(6)).not.toContain('want-water:scene')
    const lined: StudyEvent = { ...review('want-water:scene', at(5, 9)), kind: 'prioritize', rating: undefined }
    expect(on(6, [...knew, lined])).toContain('want-water:scene')
    const back = new Date(run(knew, at(6, 9), all).states.get('want-water:say')!.due!).getDate()
    expect(back).toBeGreaterThanOrEqual(8)
    const asked = [...knew, review('want-water:listen', at(back, 9)), review('want-water:say', at(back, 9, 5))]
    expect(on(back + 1, asked)).toContain('want-water:scene')
    // Hidden, it never comes back itself: what builds on it doesn't wait for that.
    const hide = (cardId: string): StudyEvent => ({ ...review(cardId, at(3, 9)), kind: 'suspend', rating: undefined })
    expect(on(6, [...knew, hide('want-water:listen'), hide('want-water:say')])).toContain('want-water:scene')
  })

  it(`brings at most ${MAX_NEW_TURNS} new your-turn dialogues a day`, () => {
    const { queue } = run(learnedDay1, at(9, 9), settings({ practicePerDay: 10 }))
    expect(practiceIn(queue.cards).filter((id) => id.endsWith(':turn'))).toHaveLength(MAX_NEW_TURNS)
  })

  it('has no same-day steps: Got it = in two days, Not yet = tomorrow, never again today', () => {
    const good = run([...learnedDay1, review('want-water:scene', at(9, 9))], at(9, 9, 30))
    const g = good.states.get('want-water:scene')!
    expect(g.phase).toBe('review')
    expect(g.due! - at(9, 9)).toBeGreaterThanOrEqual(2 * 86_400_000 - 60 * MIN)
    const bad = run([...learnedDay1, review('want-water:scene', at(9, 9), 1)], at(9, 9, 30))
    expect(bad.states.get('want-water:scene')!.due! - at(9, 9)).toBeGreaterThanOrEqual(86_400_000 - 60 * MIN)
    expect(practiceIn(bad.queue.cards)).not.toContain('want-water:scene')
  })

  it('never puts two practice cards that share an answer on one day, before or after answering one', () => {
    // so-comfy (the reply's phrase) gets a scene card of its own.
    const linked: Deck = { ...deck, notes: deck.notes.map((n) => (n.id === 'so-comfy' ? { ...n, scene: 'It feels great.', practice: { scene: 3.7 } } : n)) }
    const s = settings({ practicePerDay: 10 })
    const reply = [...learnedDay1, review('massage-good:reply', at(4, 9))]
    const due = run(reply, at(20, 9), s, 'normal', linked).states.get('massage-good:reply')!.due!
    const day = new Date(due).getDate()
    const before = practiceIn(run(reply, at(day, 9), s, 'normal', linked).queue.cards)
    expect(before).toContain('massage-good:reply')
    expect(before).not.toContain('so-comfy:scene')
    const after = practiceIn(run([...reply, review('massage-good:reply', at(day, 9, 5))], at(day, 9, 10), s, 'normal', linked).queue.cards)
    expect(after).not.toContain('so-comfy:scene')
    // Two due practice cards of one note: one of them a day.
    const both: Deck = { ...deck, notes: deck.notes.map((n) => (n.id === 'massage-good' ? { ...n, dir: 'LS', sayAudio: 'm.mp3', scene: 'x', practice: { reply: 5.6, scene: 7.9 } } : n)) }
    const ev = [...learnedDay1, ...graduate('massage-good:say', at(1, 9, 9)), review('massage-good:reply', at(4, 9)), review('massage-good:scene', at(4, 9, 1))]
    const d2 = run(ev, at(20, 9), s, 'normal', both).states
    const sameDay = new Date(Math.max(d2.get('massage-good:reply')!.due!, d2.get('massage-good:scene')!.due!)).getDate()
    const q = practiceIn(run(ev, at(sameDay, 12), s, 'normal', both).queue.cards).filter((id) => id.startsWith('massage-good:'))
    expect(q).toHaveLength(1)
  })

  it('holds a due practice review back while a sibling is studied that day', () => {
    const events = [...learnedDay1, review('want-water:scene', at(5, 9))]
    const due = run(events, at(20, 9)).states.get('want-water:scene')!.due!
    const day = new Date(due).getDate()
    expect(practiceIn(run(events, at(day, 12)).queue.cards)).toContain('want-water:scene')
    const sibling = [...events, review('want-water:say', at(day, 11))]
    expect(practiceIn(run(sibling, at(day, 12)).queue.cards)).not.toContain('want-water:scene')
  })
})

describe('which practice cards come today', () => {
  const states = run([], at(5, 9)).states
  /** A ready card at `order`, sharing its answer with nothing else. */
  const ready = (id: string, order: number, patch: Partial<PracticeCandidate> = {}): PracticeCandidate => {
    const kind = patch.state?.card.kind ?? 'scene'
    return {
      state: { ...states.get('want-water:scene')!, card: { id: `${id}:${kind}`, noteId: id, kind, order } },
      theme: id,
      hard: false,
      easy: false,
      notes: [id],
      ...patch,
      ...(patch.state && { state: { ...patch.state, card: { ...patch.state.card, id: `${id}:${kind}`, noteId: id, order } } }),
    }
  }
  const turn = (id: string, order: number) => ready(id, order, { theme: 'talk', state: states.get('dlg-a:turn')! })
  const pick = (cards: PracticeCandidate[], plan: Partial<PracticePlan> = {}) =>
    pickPractice(cards, { limit: 5, turnsLeft: 2, turnDue: false, themes: new Map(), touched: new Set(), start: 0, ...plan }).map((s) => s.card.noteId)

  it('puts phrases he finds hard first, then deck order, then the ones he has long known', () => {
    const cards = [ready('hello', 1, { easy: true }), ready('a', 2), ready('b', 3), ready('hard', 90, { hard: true }), ready('c', 4)]
    expect(pick(cards)).toEqual(['hard', 'a', 'b', 'c', 'hello'])
    expect(pick(cards, { limit: 2 })).toEqual(['hard', 'a'])
  })

  it('takes at most two from a theme, counting the ones already started today', () => {
    const food = ['f1', 'f2', 'f3', 'f4'].map((id, i) => ready(id, i, { theme: 'food' }))
    expect(pick([...food, ready('x', 9)])).toEqual(['f1', 'f2', 'x'])
    expect(pick([...food, ready('x', 9)], { themes: new Map([['food', 1]]) })).toEqual(['f1', 'x'])
  })

  it('starts near his level with the phrases it skipped', () => {
    const cards = [1, 200, 740, 779, 790].map((n) => ready(`n${n}`, n))
    expect(pick(cards, { start: 782, limit: 4 })).toEqual(['n779', 'n790', 'n740', 'n200'])
  })

  it('makes about one in seven a conversation: two or three of the first twenty', () => {
    const cards = [ready('a', 1), ready('hard', 2, { hard: true }), turn('d1', 50), turn('d2', 60)]
    expect(pick(cards, { turnDue: true })).toEqual(['d1', 'hard', 'a', 'd2'])
    // Not due: only to fill a day that would come up short.
    expect(pick(cards, { limit: 2 })).toEqual(['hard', 'a'])
    let turns = 0
    for (let started = 0; started < 20; started += 5) if (turnIsDue(started, turns)) turns++
    expect(turns).toBe(3)
  })

  it('hard means missed lately (not on its first day), easy means known well for a month', () => {
    // want-water:say missed on day 1 only; softer:say missed on day 5 and right again since.
    const events = [
      ...learnedDay1,
      review('want-water:say', at(1, 9, 4), 1),
      review('softer:say', at(5, 9), 1),
      review('softer:say', at(5, 9, 10)),
      review('softer:say', at(7, 9)),
    ]
    const practice = practiceIn(run(events, at(9, 9), settings({ practicePerDay: 2, newPerDay: 0 })).queue.cards)
    expect(practice).toEqual(['dlg-a:turn', 'softer:scene']) // want-water comes earlier in the deck
  })

  it('stays the same set all day, whatever he answers first', () => {
    const s = settings({ practicePerDay: 4, newPerDay: 0 })
    const morning = practiceIn(run(learnedDay1, at(9, 9), s).queue.cards)
    expect(morning).toHaveLength(4)
    for (const first of morning) {
      const rest = practiceIn(run([...learnedDay1, review(first, at(9, 9))], at(9, 9, 5), s).queue.cards)
      expect([first, ...rest].sort()).toEqual([...morning].sort())
    }
  })
})

describe('practice cards and the rest of the app', () => {
  it('are never left out by the starting level, which counts a skipped note as known', () => {
    const leveled = { ...deck, levels: [{ level: 1, pos: 9 }] }
    const s = settings({ levels: { km: 1 } })
    const days = [2, 3, 4].map((d) => review('thanks-much:listen', at(d, 9)))
    const { queue, states } = run(days, at(5, 9), s, 'normal', leveled)
    // Nothing learned before the cutoff, but massage-good, so-comfy, want-water and softer sit before the cutoff.
    expect(practiceIn(queue.cards)).toEqual(expect.arrayContaining(['massage-good:reply', 'want-water:scene']))
    expect(states.get('massage-good:reply')!.skipped).toBe(false)
    // Answering one doesn't bring the skipped note's phrase cards back.
    const after = run([...days, review('massage-good:reply', at(5, 9))], at(5, 10), s, 'normal', leveled)
    expect(after.states.get('massage-good:listen')!.skipped).toBe(true)
    expect(skipCount(leveled, after.states, 1)).toBe(skipCount(leveled, states, 1))
  })

  it('stay out of new phrases, the phrases started and the forecast', () => {
    const s = settings({ practicePerDay: 5 })
    const events = [...learnedDay1, review('want-water:scene', at(9, 9))]
    const { states } = run(events, at(9, 10), s)
    const stats = computeStats(deck, states, { events: [...events].sort(compareEvents), unsynced: new Set<string>(), version: 1, loaded: true }, s, at(9, 10))
    expect(stats.situations).toBe(1)
    // Its phrase was started on its own cards; a situation alone doesn't start one.
    const started = new Set(learnedDay1.map((e) => parseCardId(e.cardId).noteId)).size
    expect(countKnown(deck.notes, knowledgeMap(deck, states, s)).started).toBe(started)
    expect(tomorrowsQueue(deck, [...events].sort(compareEvents), s, at(9, 10)).queue.counts.new).toBeLessThanOrEqual(s.newPerDay)
  })

  it('are reported apart: practice answers don’t count as new phrases or repeats', () => {
    const now = new Date(2026, 0, 10, 12).getTime()
    const events = [review('hello:listen', at(9, 9)), review('want-water:scene', at(9, 9, 5)), review('want-water:scene', at(9, 9, 6), 1)]
    const [rep] = buildReports(events, {
      deviceId: 'd1',
      settings: DEFAULT_SETTINGS,
      now,
      reportedThrough: null,
      course: 'km',
      level: 0,
      app: 't',
      standalone: false,
      account: false,
    })
    expect(rep).toMatchObject({ reviews: 3, newCards: 1, repeats: 0, practice: { answers: 2, passes: 1, new: 1 } })
    // Practice tallies in their own list, which an older server strips rather than reject.
    expect(rep.cards.map((c) => c.id)).toEqual(['hello:listen'])
    expect(rep.practiceCards).toEqual([{ id: 'want-water:scene', answers: 2, fails: 1 }])
  })

  it('card ids are <note>:<kind>', () => {
    expect(cardId('dlg-a', 'turn')).toBe('dlg-a:turn')
  })
})

describe('otherAnswers', () => {
  const n = (id: string, r: string, answers?: string) => ({ id, r, lead: { answers } }) as unknown as Note
  it('the other answers the deck has to a question, not the one shown nor a part of it', () => {
    const q = { ...n('married', 'riep-kaa haey nov?'), reply: { r: 'Nov te, bong' } } as Note
    const deck = { notes: [q, n('not-yet', 'nov te', 'married'), n('young', 'knyom nov kmeng!', 'married'), n('else', 'baat', 'other')] } as unknown as Deck
    expect(otherAnswers(deck, q)).toEqual(['young'])
    // One from a topic only shows with a question of the same topic: he may not have picked it.
    const school = { ...n('teach', 'knyom tov bong-rien', 'married'), topic: 'school' } as Note
    expect(otherAnswers({ notes: [school] } as unknown as Deck, q)).toEqual([])
    expect(otherAnswers({ notes: [school] } as unknown as Deck, { ...q, topic: 'school' } as Note)).toEqual(['teach'])
  })
})

describe('otherWays', () => {
  const n = (id: string, r: string) => ({ id, r, km: r, words: [] }) as unknown as Note
  it('never offers the same words as another way to say it, nor the same words twice', () => {
    const deck = { notes: [n('hotel', 'How many people?'), n('table', 'How many people?'), n('guests', 'How many guests?')] } as unknown as Deck
    const ids = ['hotel', 'table', 'guests', 'gone']
    expect(otherWays(deck, ids, 'How many people?').map((x) => x.id)).toEqual(['guests'])
    expect(otherWays(deck, ids, 'How many for dinner?').map((x) => x.id)).toEqual(['hotel', 'guests'])
  })
})
