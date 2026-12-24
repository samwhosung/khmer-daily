import { existsSync, readFileSync } from 'node:fs'
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, type StudyEvent } from '@shared/api'
import { phrasebookSide, type Deck, type Note } from '@shared/content'
import { startAt } from '@web/components/phrases/LearnNext'
import { byTheme, lookAlikes, THEME_ART, themeSections } from '@web/components/phrases/groups'
import { enterView, PAGE, phrasebookMemory as memory } from '@web/components/phrases/memory'
import { partId } from '@web/components/phrases/PrintLink'
import { readView, viewUrl } from '@web/components/phrases/view'
import { wordPhrases } from '@web/components/word/WordSheet'
import { eventLog, recordEvent } from '@web/lib/events'
import { knowledgeOf, leftOutIn, linedUp, lineUp, nextToLearn, startCard, undoLineUp, waitingIn } from '@web/lib/knowledge'
import { addRecent, RECENT_MAX, recentIds } from '@web/lib/recent'
import { savedNotes, setSaved } from '@web/lib/saved'
import { buildQueue, computeStates, computeStats, type CardState } from '@web/lib/scheduler'
import { markSignedOut, setMe } from '@web/lib/session'
import { syncNow, wipeLocalData } from '@web/lib/sync'
import { deck, deckWithDialogue, dialogue, withLevels } from './fixtures/deck'

const DAY = 86_400_000
const NOW = new Date(2026, 5, 20, 12).getTime()
let seq = 0
const ev = (cardId: string, daysAgo: number, kind: StudyEvent['kind'] = 'review', rating: 1 | 3 = 3): StudyEvent => ({
  id: `e${String(++seq).padStart(5, '0')}`,
  cardId,
  kind,
  at: NOW - daysAgo * DAY,
  deviceId: 'd',
  ...(kind === 'review' && { rating }),
})
const byTime = (events: StudyEvent[]) => [...events].sort((a, b) => a.at - b.at)
const statesOf = (events: StudyEvent[], settings = DEFAULT_SETTINGS, d: Deck = deck) => computeStates(d, byTime(events), settings, NOW)
const note = (id: string) => deckWithDialogue.notes.find((n) => n.id === id)!

/** Passed at growing gaps until it's past three weeks. */
const mature = (cardId: string) => [100, 99.99, 96, 85, 60].map((d) => ev(cardId, d))

describe('how well he knows a phrase', () => {
  const know = (id: string, events: StudyEvent[]) => knowledgeOf(id, statesOf(events), DEFAULT_SETTINGS)

  it('new until a card is started; known only when both cards are at three weeks or more', () => {
    expect(know('hello', [])).toBe('new')
    expect(know('hello', [ev('hello:listen', 1)])).toBe('learning')
    expect(know('hello', mature('hello:listen'))).toBe('learning') // he can't say it yet
    expect(know('hello', [...mature('hello:listen'), ...mature('hello:say')])).toBe('known')
    expect(know('water', mature('water:say'))).toBe('known') // say-only: one card
  })

  it('tricky when he keeps missing it, whatever its interval; a hidden card says nothing', () => {
    const misses = [...mature('water:say'), ...[5, 4, 3].map((d) => ev('water:say', d, 'review', 1)), ev('water:say', 2)]
    expect(know('water', misses)).toBe('tricky')
    const listen = mature('hello:listen')
    const say = [ev('hello:say', 50), ...[5, 4, 3].map((d) => ev('hello:say', d, 'review', 1))]
    expect(know('hello', [...listen, ...say])).toBe('tricky')
    expect(know('hello', [...listen, ...say, ev('hello:say', 1, 'suspend')])).toBe('known')
  })
})

it('the printer finds a part of the web page', () => {
  // The same headings as in deck/tests/test_pages.py.
  expect(['With the nanny', "Don't know, can't remember", 'លេខ 0 ដល់ 19'].map(partId)).toEqual(['part-with-the-nanny', 'part-don-t-know-can-t-remember', 'part-លេខ-0-ដល់-19'])
})

describe('Learn 10 of these next', () => {
  beforeEach(async () => {
    vi.unstubAllGlobals()
    await wipeLocalData()
  })
  const live = () => computeStates(deck, eventLog.get().events, DEFAULT_SETTINGS, Date.now())
  const firstNew = (n: number) =>
    buildQueue(deck, live(), eventLog.get().events, DEFAULT_SETTINGS, Date.now())
      .cards.slice(0, n)
      .map((c) => c.card.id)

  it('takes unmet phrases in study order, not started, hidden or already lined up', () => {
    const states = statesOf([ev('water:say', 3), ev('softer:listen', 1, 'prioritize'), ev('coffee:listen', 1, 'suspend')])
    expect(nextToLearn([...deck.notes].reverse(), states, 3)).toEqual(['hello:listen', 'thanks:listen', 'massage-good:listen'])
    expect(nextToLearn([note('water'), note('softer'), note('coffee'), note('want-water')], states)).toEqual(['want-water:listen'])
    expect(startCard('water', states)).toBeUndefined()
  })

  it('leaves phrases below his starting level for last', () => {
    const d = withLevels(deck, 4)
    const states = statesOf([], { ...DEFAULT_SETTINGS, levels: { km: 1 } }, d)
    expect(nextToLearn(d.notes, states, 7)).toEqual(['water:say', 'want-water:listen', 'softer:listen', 'younger:listen', 'coffee:listen', 'thanks-much:listen', 'hello:listen'])
  })

  it('the ones his level leaves out can be lined up too, until he has met or hidden them', () => {
    const d = withLevels(deck, 4)
    const level = (events: StudyEvent[], n = 1) => statesOf(events, { ...DEFAULT_SETTINGS, levels: { km: n } }, d)
    const left = (states: Map<string, CardState>) => leftOutIn(d.notes, states).map((n) => n.id)
    expect(left(level([]))).toEqual(['hello', 'thanks', 'massage-good', 'so-comfy'])
    expect(nextToLearn(leftOutIn(d.notes, level([])), level([]), 2)).toEqual(['hello:listen', 'thanks:listen'])
    expect(left(level([ev('hello:listen', 1, 'prioritize'), ev('thanks:say', 3), ev('massage-good:listen', 1, 'suspend')]))).toEqual(['so-comfy'])
    expect(left(level([], 0))).toEqual([])
  })

  it('puts them in front in study order, and undo puts everything back', async () => {
    const before = firstNew(3)
    await lineUp(['water:say', 'softer:listen', 'coffee:listen'])
    // Every third is still the next one of his own order.
    expect(firstNew(4)).toEqual(['water:say', 'softer:listen', before[0], 'coffee:listen'])
    expect(linedUp(deck.notes, live()).sort()).toEqual(['coffee:listen', 'softer:listen', 'water:say'])
    await undoLineUp(linedUp(deck.notes, live()))
    expect(firstNew(3)).toEqual(before)
    expect(eventLog.get().events).toEqual([])
  })

  it('undo also works once the server has them, and never touches one he has answered', async () => {
    await setMe({ id: 'u1', name: 'Sam', createdAt: 0, passkeys: [] })
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit) => {
        const { events } = JSON.parse(String(init.body)) as { events?: StudyEvent[] }
        return Response.json({ cursor: 1, events: events ?? [], settings: null, hasMore: false })
      }),
    )
    const before = firstNew(3)
    const cards = ['water:say', 'softer:listen']
    await lineUp(cards)
    await syncNow()
    expect(eventLog.get().unsynced.size).toBe(0)
    await recordEvent({ cardId: 'softer:listen', kind: 'review', rating: 3 })
    await undoLineUp(cards)
    expect(live().get('water:say')).toMatchObject({ phase: 'new', prioritized: false })
    expect(live().get('softer:listen')).toMatchObject({ phase: 'learning', reps: 1 })
    expect(firstNew(3)).toContain(before[0])
    // One he had answered, started over and lined up again: undo takes that back too.
    await recordEvent({ cardId: 'softer:listen', kind: 'forget' })
    await lineUp(cards)
    await syncNow()
    await undoLineUp(cards)
    expect(cards.map((id) => live().get(id)!.prioritized)).toEqual([false, false])
    await markSignedOut()
  })

  it('undo finds the phrase on the side that was lined up, and works though he has begun the other one since (another level)', async () => {
    const cards = ['coffee:say', 'softer:listen']
    await lineUp(cards)
    await recordEvent({ cardId: 'coffee:listen', kind: 'review', rating: 3 })
    await recordEvent({ cardId: 'softer:say', kind: 'review', rating: 3 })
    await undoLineUp(['coffee:say', 'softer:say'])
    expect(cards.map((id) => live().get(id)!.prioritized)).toEqual([false, false])
    expect(live().get('coffee:listen')!.reps).toBe(1)
  })

  it('what a tap lined up is read from the log: only in this list, and only what he hasn’t started', () => {
    const at = (cardId: string, daysAgo: number) => ev(cardId, daysAgo, 'prioritize')
    const tap = [at('water:say', 2), at('softer:listen', 2), at('coffee:listen', 2)]
    expect(linedUp(deck.notes, statesOf(tap)).sort()).toEqual(['coffee:listen', 'softer:listen', 'water:say'])
    expect(linedUp([note('hello'), note('thanks')], statesOf(tap))).toEqual([])
    expect(linedUp(deck.notes, statesOf([...tap, ev('water:say', 1)])).sort()).toEqual(['coffee:listen', 'softer:listen'])
    // Started all of them, or all but a straggler: he can line up more.
    expect(linedUp(deck.notes, statesOf([...tap, ev('water:say', 1), ev('softer:listen', 1)]))).toEqual([])
    // "Learn it next" on one phrase isn't a batch, unless nothing is left to line up here.
    expect(linedUp(deck.notes, statesOf([at('water:say', 1)]))).toEqual([])
    expect(linedUp([note('water')], statesOf([at('water:say', 1)]))).toEqual(['water:say'])
    // The list marks each of them "next", until he has started it.
    expect(waitingIn(deck.notes, statesOf([...tap, ev('water:say', 1), at('hello:listen', 1)])).sort()).toEqual(['coffee', 'hello', 'softer'])
  })
})

describe('Start now, beside what is lined up', () => {
  const today = (more: object = {}, ...waiting: string[]) => ({ counts: { new: 0, learning: 0, review: 0, practice: 0, ...more }, catchUp: null, waiting: new Set(waiting) })

  it('opens today’s session only if one of those phrases is in it', () => {
    expect(startAt(null, ['a'])).toBeNull()
    expect(startAt(today({ new: 2 }, 'x', 'b'), ['a', 'b'])).toBe('/study')
    expect(startAt(today({ new: 2 }, 'x', 'y'), ['a', 'b'])).toBeNull()
  })

  it('else one on top, once today is done; not on a day that catches up', () => {
    expect(startAt(today({ review: 1 }, 'x'), ['a'])).toBeNull()
    expect(startAt(today({ learning: 1 }, 'x'), ['a'])).toBe('/study?mode=extra')
    expect(startAt(today(), ['a'])).toBe('/study?mode=extra')
    expect(startAt({ ...today(), catchUp: { goal: 20, all: 5 } }, ['a'])).toBeNull()
  })
})

describe('saved phrases', () => {
  /** Taps are never in the same millisecond. */
  const tick = () => new Promise((r) => setTimeout(r, 2))

  it('the latest of save and unsave wins, last saved first, by phrase', () => {
    const e = [ev('hello:listen', 5, 'save'), ev('water:say', 4, 'save'), ev('thanks:listen', 3, 'save'), ev('water:say', 2, 'unsave'), ev('hello:listen', 1, 'save')]
    expect(savedNotes(e)).toEqual(['hello', 'thanks'])
    // A say-only phrase that later got a listen card: unstarred on the other card.
    expect(savedNotes([ev('water:say', 2, 'save'), ev('water:listen', 1, 'unsave')])).toEqual([])
  })

  it('goes on the listen card, or the say card where there is none', async () => {
    await wipeLocalData()
    await setSaved(note('hello'), true)
    await tick()
    await setSaved(note('water'), true)
    await tick()
    await setSaved(note('hello'), false)
    expect(eventLog.get().events.map((e) => [e.cardId, e.kind])).toEqual([
      ['hello:listen', 'save'],
      ['water:say', 'save'],
      ['hello:listen', 'unsave'],
    ])
  })

  it('changes nothing about learning: same states, queue, streak and stats', () => {
    const events = byTime([...mature('hello:listen'), ev('thanks:listen', 1), ev('water:say', 0.1, 'review', 1)])
    const saves = byTime([...events, ev('hello:listen', 50, 'save'), ev('coffee:listen', 3, 'save'), ev('water:say', 0.05, 'save'), ev('hello:listen', 0.01, 'unsave')])
    const [a, b] = [events, saves].map((list, i) => {
      const states = computeStates(deck, list, DEFAULT_SETTINGS, NOW)
      const log = { events: list, unsynced: new Set<string>(), version: 9000 + i, loaded: true }
      return {
        states: [...states.values()] as CardState[],
        queue: buildQueue(deck, states, list, DEFAULT_SETTINGS, NOW),
        stats: computeStats(deck, states, log, DEFAULT_SETTINGS, NOW),
      }
    })
    expect(b).toEqual(a)
  })
})

describe('the lists', () => {
  const names = { phrases: 'Phrases', questions: 'Questions', words: 'Words', more: 'More' }
  const make = (i: number, over: Partial<Note> = {}): Note => ({ ...note('hello'), id: `x${i}`, pos: i, theme: 'food', ...over })

  it('a long theme is cut up by shape until the deck has groups; a short one is left whole', () => {
    const notes = Array.from({ length: 36 }, (_, i) => make(i, i % 3 === 0 ? { r: 'mian te?' } : i % 3 === 1 ? { words: [], r: 'svaay' } : {}))
    expect(themeSections(notes, undefined, 'km', names).map((s) => [s.label, s.notes.length])).toEqual([[null, 12], ['Words', 12], ['Phrases', 12]])
    expect(themeSections(notes.slice(0, 9), undefined, 'km', names)).toEqual([{ label: null, notes: notes.slice(0, 9) }])
  })

  it('uses the deck’s groups when it has them, in the theme’s order, the rest under More', () => {
    const notes = [make(0, { group: 'Fruit' }), make(1), make(2, { group: 'Ordering' }), make(3, { group: 'Fruit' })]
    const theme = { id: 'food', label: 'Food', emoji: '🍜', groups: ['Ordering', 'Drinks', 'Fruit'] }
    expect(themeSections(notes, theme, 'km', names).map((s) => [s.label, s.notes.map((n) => n.id)])).toEqual([
      ['Ordering', ['x2']],
      ['Fruit', ['x0', 'x3']],
      ['More', ['x1']],
    ])
  })

  it('a filter over the whole deck is cut up by theme', () => {
    expect(byTheme([note('water'), note('hello')], deck).map((s) => s.label)).toEqual(['👋 Basics', '🍜 Food'])
    expect(byTheme([note('hello')], deck)[0].label).toBeNull()
  })

  it('two rows with the same English each show the line that tells them apart', () => {
    const his = make(1, { dir: 'S', en: 'I miss you', lead: { say: '❤️ to her' } })
    const hers = make(2, { dir: 'L', en: 'I miss you', lead: { hear: '❤️ her' } })
    const both = make(3, { en: 'I Miss You', lead: {}, ctx: '👋 anyone' })
    expect([...lookAlikes([his, hers, both, note('water')], (n) => n.en)]).toEqual([
      ['x1', '❤️ to her'],
      ['x2', '❤️ her'],
      ['x3', '👋 anyone'],
    ])
  })

  it('in a search, a line of a topic he didn’t pick says whose it is', () => {
    const teachers = make(1, { dir: 'S', en: 'Tell me too!', topic: 'school', lead: { say: '🏫 to two students' } })
    const word = make(2, { en: 'Landlord', topic: 'renting', lead: { bare: true }, ctx: '🏠 anyone' })
    // Heard and said, one of his own: no line above its sound, but here it says whose it is.
    const own = make(3, { en: 'Open your books', topic: 'school', lead: {}, ctx: '🏫 you, to the class' })
    const list = [teachers, word, own, note('water')]
    expect([...lookAlikes(list, (n) => n.en, ['night'])]).toEqual([
      ['x1', '🏫 to two students'],
      ['x3', '🏫 you, to the class'],
    ])
    // He picked it, was never asked, or it isn't a search.
    for (const topics of [['school'], undefined]) expect(lookAlikes(list, (n) => n.en, topics).size).toBe(0)
  })

  it('plays his voice for what he says, hers for what he only hears', () => {
    expect(['hello', 'water', 'younger'].map((id) => phrasebookSide(note(id)))).toEqual(['say', 'say', 'listen'])
    expect(phrasebookSide(dialogue)).toBe('listen')
  })

  it('a word’s phrases: the ones he has met first, short ones before long ones', () => {
    const list = [note('so-comfy'), note('massage-good'), note('softer')]
    expect(wordPhrases(list, new Map([['massage-good', 'learning']])).map((n) => n.id)).toEqual(['massage-good', 'so-comfy', 'softer'])
  })

  it('one drawing per theme, no theme twice the same', () => {
    for (const art of Object.values(THEME_ART)) expect(new Set(Object.values(art)).size).toBe(Object.keys(art).length)
  })

  it.skipIf(!existsSync('content/deck.json')).each(['km', 'en'] as const)('...for every theme (%s), and none of a phrase that “Bedroom & swearing” hides', (course) => {
    const real = JSON.parse(readFileSync(`content/${course === 'en' ? 'deck-en' : 'deck'}.json`, 'utf8')) as Deck
    const art = THEME_ART[course]
    // Only a theme that's hidden with them (the bedroom) may have one.
    const seen = new Set(real.notes.filter((n) => !n.adult).map((n) => n.theme))
    const adult = new Set(real.notes.filter((n) => n.adult).map((n) => n.id))
    expect(Object.entries(art).filter(([theme, id]) => seen.has(theme) && adult.has(id))).toEqual([])
    expect([...seen].filter((theme) => !art[theme])).toEqual([])
    expect(Object.values(art).filter((id) => !real.notes.some((n) => n.id === id))).toEqual([])
  })
})

describe('the address and his place in it', () => {
  it('reads and writes ?theme and ?show; a theme that’s gone shows all', () => {
    const read = (s: string) => readView(new URLSearchParams(s), deck)
    expect(read('show=tricky')).toEqual({ theme: null, group: null, show: 'tricky' })
    expect(read('theme=food&show=nonsense')).toEqual({ theme: 'food', group: null, show: null })
    expect(read('theme=gone')).toEqual({ theme: null, group: null, show: null })
    expect(viewUrl({ theme: 'food', show: 'new' })).toBe('/phrases?theme=food&show=new')
    expect(viewUrl({})).toBe('/phrases')
  })

  it('reads and writes one heading of a theme; a heading that’s gone shows the theme', () => {
    const grouped = { ...deck, themes: deck.themes.map((t) => (t.id === 'food' ? { ...t, groups: ['Rice & noodles'] } : t)) }
    const address = viewUrl({ theme: 'food', group: 'Rice & noodles' })
    expect(address).toBe('/phrases?theme=food&group=Rice+%26+noodles')
    const params = new URLSearchParams(address.split('?')[1])
    expect(readView(params, grouped)).toEqual({ theme: 'food', group: 'Rice & noodles', show: null })
    expect(readView(params, deck)).toEqual({ theme: 'food', group: null, show: null })
    expect(viewUrl({ group: 'Rice & noodles' })).toBe('/phrases')
  })

  it('goes back to where he was, and opens anything else at the top', () => {
    enterView('', false)
    Object.assign(memory, { scrollY: 900 })
    enterView('theme=food', false)
    expect(memory).toMatchObject({ scrollY: 0, count: PAGE })
    Object.assign(memory, { scrollY: 5000, count: 180 })
    enterView('', true)
    expect(memory.scrollY).toBe(900)
    enterView('theme=food', true)
    expect(memory).toMatchObject({ scrollY: 5000, count: 180 })
    enterView('theme=food', false)
    expect(memory).toMatchObject({ scrollY: 0, count: PAGE })
  })

  it('Recent keeps the last ten he opened, each once', () => {
    for (let i = 0; i < 12; i++) addRecent(`p${i}`)
    addRecent('p5')
    expect(recentIds()).toHaveLength(RECENT_MAX)
    expect(recentIds().slice(0, 3)).toEqual(['p5', 'p11', 'p10'])
  })
})
