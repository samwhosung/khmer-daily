// The one way of counting (lib/work.ts): phrases, each once.
import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Rating, type StudyEvent } from '@shared/api'
import { computeStates } from '@web/lib/scheduler'
import { workDone, workLeft } from '@web/lib/work'
import { deck } from './fixtures/deck'

const at = (day: number, h: number, m = 0) => new Date(2026, 0, day, h, m).getTime()
let seq = 0
const review = (cardId: string, time: number, rating: Rating = 3): StudyEvent => ({ id: `e${++seq}`, cardId, kind: 'review', at: time, deviceId: 'd1', rating })
const statesOf = (events: StudyEvent[], now = at(9, 12)) => computeStates(deck, events, DEFAULT_SETTINGS, now)
const none = { new: 0, say: 0, review: 0, practice: 0 }

describe('what he did', () => {
  const done = (...events: StudyEvent[]) => workDone(statesOf(events), at(9, 9))

  it('counts a phrase once, however often its cards came', () => {
    expect(done(review('hello:listen', at(9, 9)), review('hello:listen', at(9, 9, 5), 1), review('hello:say', at(9, 9, 6)), review('thanks:listen', at(9, 9, 7)))).toEqual({ ...none, new: 2 })
  })

  it('saying one he had heard before isn’t a new phrase, also when he heard it again', () => {
    expect(done(review('hello:listen', at(5, 9)), review('hello:say', at(9, 9)), review('hello:listen', at(9, 9, 5)))).toEqual({ ...none, say: 1 })
  })

  it('a phrase he only says is new the first time, and to review after that', () => {
    expect(deck.notes.find((n) => n.id === 'water')!.dir).toBe('S')
    expect(done(review('water:say', at(9, 9)))).toEqual({ ...none, new: 1 })
    expect(done(review('water:say', at(5, 9)), review('water:say', at(9, 9)))).toEqual({ ...none, review: 1 })
  })

  it('leaves out what came before', () => {
    expect(done(review('hello:listen', at(9, 8)), review('thanks:listen', at(5, 9)))).toEqual(none)
    expect(done(review('hello:listen', at(9, 8)), review('hello:listen', at(9, 9)))).toEqual({ ...none, review: 1 }) // met before this session
  })
})

it('what’s left is counted the same way', () => {
  const states = statesOf([review('hello:listen', at(5, 9))])
  const cards = ['hello:listen', 'hello:say', 'thanks:listen', 'water:say'].map((id) => states.get(id)!)
  expect(workLeft(cards, states)).toEqual({ ...none, new: 2, say: 1 })
  expect(workLeft(cards.slice(0, 1), states)).toEqual({ ...none, review: 1 })
})
