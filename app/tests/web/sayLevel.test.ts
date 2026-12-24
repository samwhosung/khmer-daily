// "I understand a lot, I just can't say it" (SAY_LEVEL): the say side of every phrase, in the phrase's own place.
import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Rating, type Settings, type StudyEvent } from '@shared/api'
import { SAY_LEVEL, type Deck, type Note } from '@shared/content'
import { compareEvents } from '@web/lib/events'
import { knowledgeOf, linedUp, nextToLearn, startCard } from '@web/lib/knowledge'
import { firstPhrase, hasCheck, levelsOf, skipCount } from '@web/lib/level'
import { metFrom } from '@web/lib/play/met'
import { buildQueue, computeStates, type CardState } from '@web/lib/scheduler'
import { nextStep } from '@web/lib/studySession'
import { deck as base, deckWithDialogue, dialogue, withLevels } from './fixtures/deck'

const at = (day: number, h: number, m = 0) => new Date(2026, 0, day, h, m).getTime()
let seq = 0
const ev = (cardId: string, time: number, kind: StudyEvent['kind'] = 'review', rating: Rating = 3): StudyEvent => ({
  id: `s${String(++seq).padStart(4, '0')}`,
  cardId,
  kind,
  at: time,
  deviceId: 'd1',
  ...(kind === 'review' && { rating }),
})
/** Learned: twice on one day, once two days later; the next time is weeks away. */
const learn = (id: string, day: number) => [ev(id, at(day, 9)), ev(id, at(day, 9, 10)), ev(id, at(day + 2, 9, 10))]

const leveled = withLevels(base, 4, 7)
const settings = (level: number, more: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, newPerDay: 50, levels: { km: level }, ...more })

function run(events: StudyEvent[], level = SAY_LEVEL, now = at(5, 12), deck: Deck = base, more: Partial<Settings> = {}) {
  const s = settings(level, more)
  const sorted = [...events].sort(compareEvents)
  const states = computeStates(deck, sorted, s, now)
  return { s, states, queue: buildQueue(deck, states, sorted, s, now) }
}
const ids = (cards: CardState[]) => cards.map((c) => c.card.id)

describe('a new person who only wants to say it', () => {
  it('says every phrase he can, each in its own place; what others say to him he hears as usual', () => {
    const { queue, states } = run([])
    expect(ids(queue.cards)).toEqual([
      'hello:say', 'thanks:say', 'massage-good:listen', 'so-comfy:say', 'water:say',
      'want-water:say', 'softer:say', 'younger:listen', 'coffee:say', 'thanks-much:say',
    ])
    // Nothing counts as known, and nothing waits for a listen card that never comes.
    expect([...states.values()].some((s) => s.skipped)).toBe(false)
  })

  it('starts after the basics, as “I know the basics” does; what he had begun of them stays', () => {
    const basics = leveled.notes.filter((n) => n.band === 1).map((n) => n.id)
    const { queue, states } = run([], SAY_LEVEL, at(5, 12), leveled)
    expect(skipCount(leveled, states, SAY_LEVEL)).toBe(basics.length)
    expect(new Set([...states.values()].filter((s) => s.skipped).map((s) => s.card.noteId))).toEqual(new Set(basics))
    expect(queue.cards.some((c) => basics.includes(c.card.noteId))).toBe(false)
    expect(queue.cards[0].card.kind).toBe('say')
    const begun = [ev('hello:say', at(5, 8)), ev('thanks:say', at(5, 8), 'prioritize')]
    expect(ids(run(begun, SAY_LEVEL, at(5, 9), leveled).queue.cards)).toEqual(expect.arrayContaining(['hello:say', 'thanks:say']))
  })

  it('still gets a first look at a phrase before he is asked to say it', () => {
    const { queue, states } = run([])
    const step = nextStep(queue.cards, { states, getNote: (id) => base.notes.find((n) => n.id === id), met: new Map(), answers: [], now: at(5, 12) })
    expect(step).toMatchObject({ look: true, card: { card: { id: 'hello:say' } } })
  })

  it('starts the first run with the first phrase he says, and is never sent to the check by ear', () => {
    expect(firstPhrase(base, run([]).states, true)?.id).toBe('hello')
    expect(firstPhrase(base, run([ev('water:say', at(5, 8), 'prioritize')]).states, true)?.id).toBe('water')
    expect([0, 1, 2, 3, SAY_LEVEL].map(hasCheck)).toEqual([false, true, true, true, false])
  })

  it('is offered in every deck, also one without levels', () => {
    expect(levelsOf(base).map((o) => o.level)).toEqual([0, SAY_LEVEL])
  })
})

describe('what he has met goes by the say cards', () => {
  const said = learn('hello:say', 1)

  it('games know the phrase and its words', () => {
    const { states, s } = run(said)
    const met = metFrom({ deck: leveled, states, settings: s })
    expect([...met.notes]).toEqual(['hello'])
    expect(met.words.has('សុខ')).toBe(true)
  })

  it('a phrase he says well is known: no listen card he never gets holds it back', () => {
    const well = [...said, ev('hello:say', at(20, 9)), ev('hello:say', new Date(2026, 3, 1, 9).getTime())]
    const now = new Date(2026, 3, 2, 9).getTime()
    expect(knowledgeOf('hello', run(well, SAY_LEVEL, now).states, settings(SAY_LEVEL))).toBe('known')
    expect(knowledgeOf('hello', run(well, 0, now).states, settings(0))).toBe('learning')
  })

  it('answers and scenes come once he can say the phrase, conversations once he has heard them', () => {
    const practice = (n: Note): Note =>
      n.id === 'thanks' ? { ...n, reply: { km: 'x', r: 'x', en: 'x', noteId: 'so-comfy' }, practice: { reply: 1.5 } }
      : n.id === 'hello' ? { ...n, scene: 'You meet a friend.', practice: { scene: 0.5 } }
      : n
    const deck: Deck = { ...deckWithDialogue, notes: [...base.notes.map(practice), { ...dialogue, practice: { turn: 10.3 } }] }
    const learned = ['hello:say', 'thanks:say', 'so-comfy:say', `${dialogue.id}:listen`].flatMap((id) => learn(id, 1))
    // Two more study days: practice starts after three.
    const events = [...learned, ev('water:say', at(4, 9)), ev('water:say', at(4, 9, 10))]
    const practiced = (log: StudyEvent[]) => ids(run(log, SAY_LEVEL, at(6, 12), deck).queue.cards).filter((id) => /:(reply|scene|turn)$/.test(id))
    expect(practiced(events)).toEqual(expect.arrayContaining(['hello:scene', 'thanks:reply', `${dialogue.id}:turn`]))
    expect(practiced(events.filter((e) => !e.cardId.startsWith('thanks:')))).not.toContain('thanks:reply')
  })
})

describe('changing his mind loses nothing', () => {
  it('listen cards he had begun go on, and their say cards come at once', () => {
    const events = [ev('hello:listen', at(4, 9)), ev('hello:listen', at(4, 9, 10)), ev('thanks:listen', at(4, 11)), ev('thanks:listen', at(4, 11, 10))]
    const { states, queue } = run(events)
    const before = run(events, 0).states
    for (const id of ['hello:listen', 'thanks:listen']) expect(states.get(id)).toEqual(before.get(id))
    // The one begun first is said first, before phrases he hasn't met.
    expect(ids(queue.cards).filter((id) => id.endsWith(':say')).slice(0, 2)).toEqual(['hello:say', 'thanks:say'])
  })

  it('going back brings the listen cards again, and what he said stays as it was', () => {
    const events = learn('hello:say', 1)
    const back = run(events, 0)
    const { card: _, ...before } = run(events).states.get('hello:say')!
    expect(back.states.get('hello:say')).toMatchObject(before) // only its place among the new ones is another
    expect(ids(back.queue.cards)).toEqual(expect.arrayContaining(['hello:listen', 'thanks:listen']))
    expect(ids(back.queue.cards)).not.toContain('thanks:say') // heard first again
  })

  it('on to a level that leaves the basics out, what he says of them isn’t asked by ear as new; what he lined up is', () => {
    const events = learn('hello:say', 1)
    const { states, queue } = run(events, 1, at(5, 12), leveled)
    expect(states.get('hello:listen')!.skipped).toBe(true)
    expect(ids(queue.cards)).not.toContain('hello:listen')
    expect(states.get('hello:say')).toMatchObject({ skipped: false, reps: 3 })
    const well = [...events, ev('hello:say', at(20, 9)), ev('hello:say', new Date(2026, 3, 1, 9).getTime())]
    const now = new Date(2026, 3, 2, 9).getTime()
    expect(knowledgeOf('hello', run(well, 1, now, leveled).states, settings(1))).toBe('known')
    expect(ids(run([...events, ev('hello:listen', at(5, 8), 'prioritize')], 1, at(5, 12), leveled).queue.cards)[0]).toBe('hello:listen')
  })

  it('going back after two weeks, the listen cards take every third new place at most, all day long', () => {
    const note = (i: number): Note => ({ ...base.notes[1], id: `p${i}`, pos: i, km: `p${i}`, r: `p${i}`, dir: 'LS' })
    const deck: Deck = { ...base, sayDelay: 15, notes: Array.from({ length: 80 }, (_, i) => note(i)) }
    const said = new Set(Array.from({ length: 40 }, (_, i) => `p${i}`))
    let log = [...said].flatMap((id, i) => learn(`${id}:say`, 1 + (i % 10)))
    const more = { minutesPerDay: 0, newPerDay: 9 }
    for (let day = 14; day < 17; day++) {
      const back = () => run(log, 0, at(day, 12), deck, more).queue.cards.filter((c) => c.phase === 'new')
      const today = back()
      expect(today).toHaveLength(9)
      expect(today.filter((c) => said.has(c.card.noteId)).map((c) => c.card.kind), `day ${day}`).toEqual(['listen', 'listen', 'listen'])
      // The plan of the morning, in whatever order they come.
      for (const [i, c] of [...today].reverse().entries()) {
        log = [...log, ev(c.card.id, at(day, 11, i))]
        expect(new Set(ids(back()))).toEqual(new Set(ids(today.slice(0, today.length - 1 - i))))
      }
    }
  })

  it('“Learn it next” is about the phrase, whichever side comes first by now', () => {
    const wishedSay = [ev('coffee:say', at(5, 8), 'prioritize')]
    const wishedListen = [ev('coffee:listen', at(5, 8), 'prioritize')]
    for (const wish of [wishedSay, wishedListen]) {
      expect(ids(run(wish).queue.cards)[0]).toBe('coffee:say')
      expect(ids(run(wish, 0).queue.cards)[0]).toBe('coffee:listen')
      expect(linedUp(base.notes, run(wish).states)).toEqual([])
      expect(startCard('coffee', run(wish).states)).toBeUndefined()
    }
    expect(nextToLearn(base.notes, run([]).states, 2)).toEqual(['hello:say', 'thanks:say'])
  })

  it('a phrase he hid stays away on both sides, before and after', () => {
    for (const [hidden, level] of [['hello:listen', SAY_LEVEL], ['hello:say', 0]] as const) {
      const { queue } = run([ev(hidden, at(5, 8), 'suspend')], level)
      expect(ids(queue.cards).filter((id) => id.startsWith('hello:'))).toEqual([])
    }
  })

  it('an app that doesn’t know the choice leaves nothing out: no deck has such a level', () => {
    expect(leveled.levels!.some((l) => l.level === SAY_LEVEL)).toBe(false)
  })
})
