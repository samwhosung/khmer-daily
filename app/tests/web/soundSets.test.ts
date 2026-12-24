import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, NEW_PERSON, type StudyEvent } from '@shared/api'
import type { Deck } from '@shared/content'
import { computeStates } from '@web/lib/scheduler'
import { setWith, soundSets } from '@web/lib/soundSets'
import { deck } from './fixtures/deck'

const now = new Date(2026, 0, 10, 9).getTime()
// Which sets come next depends on the day.
beforeEach(() => void vi.useFakeTimers({ now, toFake: ['Date'] }))
afterEach(() => void vi.useRealTimers())

/** 300 phrases with a normal and a slow clip each. Every tenth belongs to a topic, p290 and p291 are the emergency phrases. */
const long: Deck = {
  ...deck,
  sayDelay: 1000,
  topics: [
    { id: 'kids', emoji: '', title: 'Kids', blurb: '', first: ['p5'] },
    { id: 'work', emoji: '', title: 'Work', blurb: '' },
  ],
  emergency: [{ label: 'Help', notes: ['p290', 'p291'] }],
  levels: [{ level: 1, pos: 10 }],
  notes: Array.from({ length: 300 }, (_, i) => ({
    ...deck.notes[1], id: `p${i}`, dir: 'LS' as const, pos: i, band: (i < 10 ? 1 : 2) as 1 | 2, topic: i % 10 === 9 ? (i % 20 === 9 ? 'kids' : 'work') : undefined,
    audio: `a${i}.mp3`, audioSlow: `s${i}.mp3`, sayAudio: undefined, sayAudioSlow: undefined, note: undefined, reply: undefined, chunks: undefined, practice: undefined,
  })),
}
let n = 0
const event = (cardId: string, kind: StudyEvent['kind'] = 'review'): StudyEvent => ({ id: `e${++n}`, cardId, kind, ...(kind === 'review' && { rating: 3 as const }), at: now - 1000 + n, deviceId: 'd' })
const data = (events: StudyEvent[], more: Partial<typeof DEFAULT_SETTINGS>, deck = long) => {
  const settings = { ...DEFAULT_SETTINGS, ...more }
  return { deck, log: { events, unsynced: new Set<string>(), version: 1, loaded: true }, settings, states: computeStates(deck, events, settings, now) }
}
const sets = (events: StudyEvent[], more: Partial<typeof DEFAULT_SETTINGS>) => soundSets(data(events, more))

it('first what he needs next: the phrases of two weeks at his pace and the emergency phrases, both ways to hear them', () => {
  const { soon, all } = sets([], { minutesPerDay: 0, newPerDay: 5 })
  expect(soon).toEqual(expect.arrayContaining(['a0.mp3', 's0.mp3', 'a69.mp3', 's69.mp3', 'a290.mp3']))
  expect(soon).not.toContain('a70.mp3')
  expect(soon.length).toBeLessThan(all.length / 3)
  expect(sets([], NEW_PERSON).soon.length).toBeGreaterThan(100)
})

it('with them what he has met, starred or lined up, wherever it stands; not what his level leaves out', () => {
  const { soon } = sets([event('p200:listen'), event('p210:listen', 'save'), event('p220:listen', 'prioritize')], { minutesPerDay: 0, newPerDay: 1, levels: { km: 1 } })
  expect(soon).toEqual(expect.arrayContaining(['a200.mp3', 'a210.mp3', 'a220.mp3', 'a10.mp3', 'a22.mp3']))
  expect(soon).not.toContain('a0.mp3')
  expect(soon).not.toContain('a23.mp3')
})

it('his topics: only those he picked, with the phrases they start with', () => {
  expect(sets([], {}).topics).toEqual([])
  const { topics, all } = sets([], { topics: ['kids'] })
  expect(topics).toHaveLength(2 * (15 + 1))
  expect(topics).toEqual(expect.arrayContaining(['a5.mp3', 'a9.mp3']))
  expect(topics).not.toContain('a19.mp3')
  expect(all).toEqual(expect.arrayContaining(topics))
})

it('his topics: with the phrases of everyone’s that their sets have, not the sets of others', () => {
  const pack = (id: string, notes: string[], topic?: string) => ({ id, emoji: '', title: id, blurb: '', cover: notes[0], notes, topic })
  const deck: Deck = { ...long, packs: [pack('nanny-day', ['p5', 'p280'], 'kids'), pack('new-at-work', ['p281'], 'work'), pack('eating-out', ['p282'])] }
  const { topics } = soundSets(data([], { topics: ['kids'] }, deck))
  expect(topics).toEqual(expect.arrayContaining(['a280.mp3', 's280.mp3']))
  for (const f of ['a281.mp3', 'a282.mp3']) expect(topics).not.toContain(f)
})

it('and what Today’s games play with those phrases: the numbers, Mix it up with its words, the sets of the next days', () => {
  const word = (km: string) => ({ km, r: km, g: km })
  const sentence = (id: string, w: string) => ({ id, en: id, r: id, km: id, audio: `${id}.mp3`, words: [word(w)], slot: [0, 1] as [number, number] })
  const pattern = (id: string, like: string, w: string) => ({ id, en: id, r: id, like, items: [1, 2, 3].map((i) => sentence(`${id}-${i}`, w)).concat(sentence(`${id}-later`, 'w250')) })
  const pack = (id: string, notes: string[]) => ({ id, emoji: '', title: id, blurb: '', cover: notes[0], notes })
  const games: Deck = {
    ...long,
    notes: long.notes.map((n, i) => ({ ...n, words: [word(`w${i}`)] })),
    lexicon: { w3: { ...word('w3'), audio: 'w3.mp3' }, w250: { ...word('w250'), audio: 'w250.mp3' } },
    drill: { prices: [{ id: 'pr-1', value: 500, kind: 'riel', display: '500 riel', km: '', r: '', spk: 'f', ctx: '', audio: 'price.mp3', audioSlow: 'price-slow.mp3' }] },
    patterns: [pattern('near', 'p2', 'w3'), pattern('far', 'p260', 'w3')],
    packs: [pack('eating-out', ['p1', 'p280']), pack('bars', ['p2', 'p281']), pack('temple', ['p3', 'p282']), pack('wedding', ['p4', 'p283'])],
  }
  const his = data([event('p0:listen')], { minutesPerDay: 0, newPerDay: 5, topics: [] }, games)
  const { soon } = soundSets(his)
  expect(soon).toEqual(expect.arrayContaining(['price.mp3', 'price-slow.mp3', 'near-1.mp3', 'w3.mp3', 'a280.mp3', 's280.mp3', 'a281.mp3', 'a282.mp3']))
  for (const f of ['near-later.mp3', 'far-1.mp3', 'w250.mp3', 'a283.mp3']) expect(soon).not.toContain(f)
  // What is only in a bigger one is said under the button that stays silent.
  expect([setWith(his, 'near-1.mp3'), setWith(his, 'a283.mp3'), setWith(his, 'gone.mp3')]).toEqual(['soon', 'all', undefined])
})
