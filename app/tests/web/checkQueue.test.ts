import { describe, expect, it } from 'vitest'
import { checkKey, readAsked, textHash } from '@shared/checks'
import type { Deck, Note } from '@shared/content'
import { buildCheckItems, type CheckItem, choices, leftToCheck, mixed, otherWays } from '@shared/checkQueue'
import { countChecks } from '@web/lib/checkCount'

let pos = 0
const note = (id: string, over: Partial<Note> = {}): Note =>
  ({ id, pos: pos++, theme: 'x', band: 1, dir: 'LS', km: `ខ្មែរ ${id}`, r: id, en: `English ${id}`, ctx: 'anyone', spk: 'f', words: [], audio: `${id}.mp3`, audioSlow: '', ...over }) as Note
const deck = (...notes: Note[]) => ({ version: '1', notes }) as Deck
const ids = (items: { noteId: string }[]) => items.map((i) => i.noteId)

describe('textHash', () => {
  it('stays what it is: rows on the server and lines in deck/checked.tsv carry it (deck/tests/test_checked.py has the same pair)', () => {
    expect(textHash('ទៅណា?', 'Where to?')).toBe('0e41e37a')
  })
  it('spaces don’t count, words do', () => {
    expect(textHash('ទៅ ណា​?', ' Where to?')).toBe('0e41e37a')
    expect(textHash('ទៅណា', 'Where to?')).not.toBe('0e41e37a')
    expect(textHash('ទៅណា?', 'Where to?', 'Natural?')).not.toBe('0e41e37a')
  })
})

describe('what is asked, in order', () => {
  it('questions, everyone’s, topics; adult last and only when the link asks for it', () => {
    const d = deck(note('t', { topic: 'work' }), note('x', { adult: true }), note('a'), note('b'))
    const q = [{ id: 'b', ask: 'Natural?' }, { id: 'x', ask: 'Too strong?' }, { km: 'ថ្មី', en: 'new', ask: 'Which word?' }, { km: 'ថ្មី', en: 'new', course: 'en' as const, ask: 'other app too' }, { id: 'en-z', ask: 'other app' }]
    const own = `q-${textHash('ថ្មី', 'new')}`
    expect(ids(buildCheckItems('km', [d, deck()], q, false))).toEqual(['b', own, 'a', 't'])
    const all = buildCheckItems('km', [d, deck()], q, true)
    expect(ids(all)).toEqual(['b', 'x', own, 'a', 't'])
    expect(all[0].ask).toBe('Natural?')
    expect(ids(buildCheckItems('km', [d, deck()], [], true))).toEqual(['a', 'b', 't', 'x'])
  })

  it('the emergency phrases come right after the questions, in its own order', () => {
    const d = { ...deck(note('a'), note('help'), note('bleeding', { topic: 'health' }), note('b')), emergency: [{ label: '1', notes: ['bleeding', 'gone'] }, { label: '2', notes: ['help'] }] }
    expect(ids(buildCheckItems('km', [d, d], [{ id: 'b', ask: '?' }], false))).toEqual(['b', 'bleeding', 'help', 'a'])
  })

  it('a question is asked though the phrase is checked, and then the phrase isn’t asked again', () => {
    const d = [deck(note('a'), note('b'))]
    const [a] = buildCheckItems('en', d, [], false)
    const q = [{ id: 'a', ask: 'Natural?' }]
    const items = buildCheckItems('km', d, q, false)
    const left = leftToCheck(items, { mine: {}, checked: [a.key] })
    expect(left.map((i) => [i.noteId, i.ask])).toEqual([['a', 'Natural?'], ['b', undefined]])
    expect(ids(leftToCheck(items, { mine: { [left[0].key]: { verdict: 'unsure', at: 1 } }, checked: [] }))).toEqual(['b'])
  })

  it('a man’s and a woman’s phrase are one item when they read the same, else two in a row', () => {
    const [a, b, c] = [note('a'), note('b'), note('c')]
    const items = buildCheckItems('km', [deck(a, b), deck({ ...a, pos: 9 }, { ...b, km: 'ចាស' }, c)], [], false)
    expect(items.map((i) => [i.noteId, i.learner])).toEqual([['a', undefined], ['b', 'man'], ['b', 'woman'], ['c', undefined]])
    expect(items[1].key).not.toBe(items[2].key)
    // Not where only the English differs: nobody is asked twice about the same Khmer.
    expect(buildCheckItems('km', [deck(a), deck({ ...a, en: 'other English' })], [], false).map((i) => [i.lines[0].en, i.learner])).toEqual([['English a', undefined]])
    // What they only hear is said to them, not by them.
    const heard = { ...b, dir: 'L' } as Note
    expect(buildCheckItems('km', [deck(heard), deck({ ...heard, km: 'ចាស' })], [], false).map((i) => i.heard)).toEqual([true, true])
    expect(items[1].heard).toBeUndefined()
  })

  it('English Daily has one deck, and only its own questions', () => {
    const items = buildCheckItems('en', [deck(note('en-a'), note('en-b'))], [{ id: 'en-b', ask: '?' }, { id: 'a', ask: '?' }], false)
    expect(items.map((i) => [i.noteId, i.learner])).toEqual([['en-b', undefined], ['en-a', undefined]])
  })

  it('an answer comes along unless it’s a phrase of its own; a conversation has all its lines', () => {
    const reply = { km: 'បាទ', r: 'baat', en: 'Yes' }
    const talk = [{ who: 'you', km: 'ក', r: '', en: '1' }, { who: 'her', km: 'ខ', r: '', en: '2' }] as Note['lines']
    const items = buildCheckItems('en', [deck(note('a', { reply }), note('b', { reply: { ...reply, noteId: 'yes' } }), note('c', { lines: talk }))], [], false)
    expect(items.map((i) => i.lines.map((l) => l.km))).toEqual([['ខ្មែរ a', 'បាទ'], ['ខ្មែរ b'], ['ក', 'ខ']])
    expect(items[2].title).toBe('English c')
  })

  it('leaves out what they answered and what others checked, until the text changes', () => {
    const [a, b, c] = [note('a'), note('b'), note('c')]
    const items = buildCheckItems('en', [deck(a, b, c)], [], false)
    const mine = { [items[0].key]: { verdict: 'unsure', at: 1 } } as const
    const checked = [items[1].key, checkKey('c', '00000000')]
    expect(ids(leftToCheck(items, { mine, checked }))).toEqual(['c'])
    const later = buildCheckItems('en', [deck({ ...a, en: 'other words' }, b, c)], [], false)
    expect(ids(leftToCheck(later, { mine, checked }))).toEqual(['a', 'c'])
  })

  it('what somebody would say differently comes first, with their words, unless they said it themselves', () => {
    const items = buildCheckItems('en', [deck(note('a'), note('b'), note('c'))], [], false)
    const said = { [items[2].key]: ['ថ្មី'], [items[1].key]: [] }
    const left = leftToCheck(items, { mine: {}, checked: [], said })
    expect(left.map((i) => [i.noteId, i.others])).toEqual([['b', []], ['c', ['ថ្មី']], ['a', undefined]])
    expect(ids(leftToCheck(items, { mine: { [items[2].key]: { verdict: 'change', at: 1 } }, checked: [], said }))).toEqual(['b', 'a'])
  })
})

describe('what there is to tap', () => {
  const items = (over: Partial<Note>, q: object = {}, ways: Record<string, string[]> = {}) =>
    buildCheckItems('en', [deck(note('a', { km: 'ឈប់នៅទីនេះ!', ...over }))], 'ask' in q ? [{ id: 'a', ...(q as { ask: string }) }] : [], false, ways)
  const reply = { km: 'បាទ', r: 'baat', en: 'Yes' }

  it('a question with other ways: ours is among them, in an order that is always the same but not always first', () => {
    const [q] = items({}, { ask: 'You are home.', askKm: 'អ្នកដល់ផ្ទះហើយ។', or: ['ឈប់ត្រង់នេះ', 'ដល់ហើយ'] })
    expect(q).toMatchObject({ ask: 'You are home.', askKm: 'អ្នកដល់ផ្ទះហើយ។' })
    // Only `ask` makes another question of it: new ways or better Khmer ask nobody again.
    expect(items({}, { ask: 'You are home.' })[0].key).toBe(q.key)
    const shown = choices(q)
    expect(shown).toHaveLength(3)
    expect(shown.filter((w) => !w.theirs)).toEqual([{ km: 'ឈប់នៅទីនេះ!' }])
    expect(choices(items({}, { ask: 'You are home.', or: ['ដល់ហើយ', 'ឈប់ត្រង់នេះ'] })[0])).toEqual(shown)
    const first = Array.from({ length: 60 }, (_, i) => !choices({ ...q, key: `a#${i}` })[0].theirs).filter(Boolean).length
    expect(first).toBeGreaterThan(8)
    expect(first).toBeLessThan(35)
  })

  it('a phrase has its other ways for whoever says ours isn’t right, but not the one that it is, nor one twice', () => {
    const [p] = items({}, {}, { a: ['ឈប់ នៅទីនេះ', 'ឈប់ត្រង់នេះ'] })
    expect([p.or, p.ways?.length]).toEqual([undefined, 2])
    expect(otherWays({ ...p, others: ['ឈប់សិន', 'ឈប់ត្រង់នេះ។'] }).map((w) => w.km)).toEqual(['ឈប់សិន', 'ឈប់ត្រង់នេះ។'])
    expect(otherWays(items({})[0])).toEqual([])
  })

  it('the other ways are for his words: hers, where they differ, are asked about without them', () => {
    const b = note('b')
    const both = buildCheckItems('km', [deck(b), deck({ ...b, km: 'ចាស' })], [], false, { b: ['បាទបង'] })
    expect(both.map((i) => [i.learner, i.ways])).toEqual([['man', ['បាទបង']], ['woman', undefined]])
  })

  it('with an answer under it a way changes the phrase alone, and what somebody suggested is found again', () => {
    const [p] = items({ reply }, {}, { a: ['ឈប់ត្រង់នេះ'] })
    expect(otherWays(p)).toEqual([{ km: 'ឈប់ត្រង់នេះ', theirs: 'ឈប់ត្រង់នេះ\nបាទ' }])
    expect(otherWays({ ...p, others: ['ឈប់ត្រង់នេះ\nបាទ', 'ឈប់សិន\nចាស'] }).map((w) => w.km)).toEqual(['ឈប់ត្រង់នេះ', 'ឈប់សិន\nចាស'])
  })

  it('a conversation has no other ways: no sentence stands for it', () => {
    const [t] = items({ lines: [{ who: 'you', km: 'ក', r: '', en: '1' }] as Note['lines'] }, { ask: 'Natural?', or: ['ខ'] }, { a: ['ខ'] })
    expect([t.ask, t.or, t.ways]).toEqual(['Natural?', undefined, undefined])
  })

  it('/help mixes the first questions and the first phrases, one of each in turn', () => {
    const list = Array.from({ length: 20 }, (_, i) => ({ key: `${i}`, noteId: i < 10 ? `q${i}` : `p${i - 10}`, lines: [], ...(i < 10 && { or: ['x'] }) }) as CheckItem)
    const same = (x: CheckItem[]) => x
    expect(ids(mixed(list, 6, same))).toEqual(['q0', 'p0', 'q1', 'p1', 'q2', 'p2'])
    expect(ids(mixed(list, 4, (x) => [...x].reverse()))).toEqual(['q1', 'p1', 'q0', 'p0'])
    expect(ids(mixed(list.slice(9), 5, same))).toEqual(['q9', 'p0', 'p1', 'p2', 'p3']) // few questions left: more phrases
    expect(ids(mixed(list.slice(0, 11), 5, same))).toEqual(['q0', 'p0', 'q1', 'q2', 'q3'])
    expect(mixed([], 5, same)).toEqual([])
  })

  it('/help is mostly everyday things: nothing heavy first, at most three in ten', () => {
    const phrase = (i: number, more = {}) => note(`p${i}`, { en: 'Good morning', ...more })
    const d = {
      ...deck(...Array.from({ length: 30 }, (_, i) => phrase(i, i < 15 ? { theme: 'health' } : {})), phrase(30), phrase(31, { en: 'My father passed away' }), phrase(32, { en: 'Call the police!' })),
      emergency: [{ label: 'x', notes: ['p30'] }],
    }
    const questions = Array.from({ length: 12 }, (_, i) => ({ km: `ក${i}`, en: 'Hello', ask: i < 6 ? `${i} There was an accident.` : `${i} You are at the market.`, or: ['ខ'] }))
    const items = buildCheckItems('en', [d], questions.map((q) => ({ ...q, course: 'en' as const })), false)
    expect(ids(items.filter((i) => i.grave && !i.or)).sort()).toEqual([...Array.from({ length: 15 }, (_, i) => `p${i}`), 'p30', 'p31', 'p32'].sort())
    expect(items.filter((i) => i.grave && i.or)).toHaveLength(6)
    const next = mixed(items, 20, (x) => [...x].reverse())
    expect(new Set(next.map((i) => i.key)).size).toBe(20)
    expect(next.map((i) => !!i.grave)).toEqual(next.map((_, i) => [3, 6, 9].includes(i % 10)))
    expect(next.filter((i) => i.grave && !i.or).map((i) => i.noteId)).toContain('p30') // the emergency phrases still come early
    // When nothing else is left, they are asked all the same.
    expect(mixed(items, 99, (x) => x)).toHaveLength(items.length)
  })

  it('a situation in Khmer comes along with the phrases that have that line', () => {
    const d = deck(note('a', { ctx: '🛒 vendor' }), note('b', { ctx: 'constructor' }))
    expect(buildCheckItems('km', [d], [], false, {}, { '🛒 vendor': 'អ្នកលក់' }).map((i) => i.ctxKm)).toEqual(['អ្នកលក់', undefined])
    expect(buildCheckItems('km', [d], [], false)[0].ctxKm).toBeUndefined()
  })

  it('reads questions.json as it was, too', () => {
    const q = [{ id: 'a', ask: '?' }]
    expect(readAsked(q)).toEqual({ questions: q, ways: {}, when: {} })
    expect(readAsked({ questions: q, ways: { a: ['ខ'] } })).toEqual({ questions: q, ways: { a: ['ខ'] }, when: {} })
    expect(readAsked({ questions: q, when: { x: 'ក' } })).toEqual({ questions: q, ways: {}, when: { x: 'ក' } })
  })
})

it('counts today’s (from 4 in the morning) and all checks, without “not sure”', () => {
  const now = new Date(2026, 11, 25, 1).getTime() // still the evening of the 24th
  const at = (h: number) => new Date(2026, 11, 24, h).getTime()
  expect(countChecks({ a: { verdict: 'ok', at: at(21) }, b: { verdict: 'change', at: at(3) }, c: { verdict: 'unsure', at: at(22) } }, now)).toEqual({ today: 1, all: 2 })
})
