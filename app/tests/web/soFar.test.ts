import { describe, expect, it } from 'vitest'
import type { StudyEvent } from '@shared/api'
import type { Deck } from '@shared/content'
import { metBefore, metSoFar, topicsBefore, TOPICS_CAME } from '@web/lib/soFar'
import { deck as tiny } from './fixtures/deck'

const DAY = 86_400_000
let seq = 0
const ev = (cardId: string, at: number, kind: StudyEvent['kind'] = 'review'): StudyEvent => ({ id: `e${++seq}`, cardId, kind, at, deviceId: 'd', ...(kind === 'review' && { rating: 3 as const }) })
const note = (id: string, topic?: string) => ({ ...tiny.notes[0], id, ...(topic && { topic }) })
const LOVE = Array.from({ length: 12 }, (_, i) => `l${i + 1}`)
const NIGHT = Array.from({ length: 11 }, (_, i) => `n${i + 1}`)
const deck: Deck = {
  ...tiny,
  topics: ['love', 'night', 'school'].map((id) => ({ id, emoji: '', title: id, blurb: '' })),
  notes: [note('hello'), ...LOVE.map((id) => note(id, 'love')), ...NIGHT.map((id) => note(id, 'night')), ...['s1', 's2', 's3'].map((id) => note(id, 'school'))],
}

describe('the topics someone was in before there were any', () => {
  const past = TOPICS_CAME - 30 * DAY
  const later = TOPICS_CAME + 30 * DAY
  const before = [ev('hello:listen', past), ev('l1:say', past + 1), ...[...LOVE.slice(0, 11), ...NIGHT.slice(0, 10)].map((id, i) => ev(`${id}:listen`, past + 2 + i))]
  it('more than the ten that the old order gave everybody in the first days; a phrase counts once', () => {
    expect(topicsBefore(deck, before, later)).toEqual(['love'])
    expect(topicsBefore(deck, before.slice(0, 12), later)).toBeUndefined()
  })
  it('English Daily gave everybody a few of every job: more than three keep that mix', () => {
    const en: Deck = { ...deck, course: 'en' }
    const some = [...LOVE.slice(0, 4), ...NIGHT.slice(0, 3)].map((id, i) => ev(`${id}:listen`, past + i))
    expect(topicsBefore(en, some, later)).toEqual(['love'])
    expect(topicsBefore(deck, some, later)).toBeUndefined()
  })
  it('never changes with what he answers since: the same on every device, for good', () => {
    const since = NIGHT.map((id, i) => ev(`${id}:listen`, TOPICS_CAME + i))
    expect(topicsBefore(deck, [...before, ...since], later)).toEqual(['love'])
    expect(topicsBefore(deck, since, later)).toBeUndefined()
  })
  it('answers given up to the release count, but none of today: his order stays the same all day', () => {
    const lastDay = TOPICS_CAME - DAY
    const events = [...before, ev('n11:listen', lastDay + 1)]
    expect(topicsBefore(deck, events, lastDay)).toEqual(['love'])
    expect(topicsBefore(deck, events, lastDay + DAY)).toEqual(['love', 'night'])
  })
})

describe('what he had met when today began', () => {
  const at = (day: number, h: number) => new Date(2027, 0, day, h).getTime()
  const events = [ev('l2:listen', at(4, 9)), ev('hello:listen', at(4, 10)), ev('l3:listen', at(4, 11), 'prioritize'), ev('l1:reply', at(4, 12)), ev('hello:say', at(5, 3)), ev('n1:listen', at(5, 9))]
  it('in the order he met it; a practice card or a wish is no phrase met', () => {
    expect([...metBefore(events, at(5, 4))]).toEqual(['l2', 'hello'])
  })
  it('stays the same object all day, whatever he answers, and grows overnight', () => {
    const s = { dayStartsAtHour: 4 }
    const morning = metSoFar(events, at(5, 8), s)
    expect([...morning]).toEqual(['l2', 'hello'])
    expect(metSoFar([...events, ev('n2:listen', at(5, 20))], at(5, 21), s)).toBe(morning)
    expect([...metSoFar(events, at(6, 8), s)]).toEqual(['l2', 'hello', 'n1'])
  })
})
