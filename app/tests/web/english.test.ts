// English Daily's side of what both apps share: words and their keys, the number drill, the search.
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { artFile, wordKeys, type Deck } from '@shared/content'
import { notesWithWord } from '@web/lib/content'
import { drillNumbers, drillSets, makeRounds, sayNumbers } from '@web/lib/drill'
import { oneSpelling } from '@web/lib/khmerText'
import { findPlaces } from '@web/lib/places'
import { seeded } from '@web/lib/play/round'
import { search } from '@web/lib/search'
import { deck as deckKm } from './fixtures/deck'
import { deckEn as deck } from './fixtures/deckEn'

const file = 'content/deck-en.json'
const built = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Deck) : null

describe('words', () => {
  it('a phrase’s words are its chips; in Khmer Daily one word alone is the phrase itself', () => {
    expect(wordKeys(deck.notes[1])).toEqual(['please', 'wait', 'a moment'])
    expect(wordKeys(deck.notes[0])).toEqual(['hello'])
    expect(wordKeys(deckKm.notes.find((n) => n.id === 'thanks')!)).toEqual(['អរគុណ'])
    expect(notesWithWord(deck, 'you').map((n) => n.id)).toEqual(['en-love', 'en-family'])
  })

  it.runIf(built)('every chip in the built deck opens a word', () => {
    const missing = built!.notes.flatMap((n) => [n.words, n.reply?.words ?? [], ...(n.lines ?? []).map((l) => l.words ?? [])].flat()).filter((w) => !built!.lexicon[w.km])
    expect(missing).toEqual([])
  })

  it('each app has its own drawings', () => {
    expect([artFile('km'), artFile('en')]).toEqual(['art.json', 'art-en.json'])
  })
})

describe('the number drill', () => {
  it('has a set for each kind of number the deck brings', () => {
    expect(drillSets(deck)).toEqual(['prices', 'times', 'phones'])
    expect(drillNumbers(deck, 'prices').map((p) => p.display)).toEqual(['$15', '5,000 riel'])
    expect(drillNumbers(deck, 'times').map((p) => p.display)).toEqual(['7:30'])
    expect(drillSets({ ...deck, drill: undefined })).toEqual([])
    expect(drillSets({ ...deck, drill: { prices: drillNumbers(deck, 'prices') } })).toEqual(['prices'])
  })

  it.runIf(built?.drill)('to say: a price in full, and the short way people say it; every time and phone number is there', () => {
    const say = (set: 'prices' | 'times' | 'phones') => new Map(sayNumbers(built!, drillNumbers(built!, set)).map((x) => [x.price.display, [x.price.r, ...x.also]]))
    expect(say('prices').get('$4.50')).toEqual(['four dollars and fifty cents', 'four fifty'])
    expect(say('times').get('7:30')).toEqual(['seven thirty', 'half past seven'])
    for (const set of drillSets(built!)) expect(say(set).size).toBe(new Set(drillNumbers(built!, set).map((p) => p.display)).size)
  })

  it('to say: who says "seven thirty" where the clip says "half past seven" is told that it works', () => {
    const half = { ...drillNumbers(deck, 'times')[0], id: 'en-pr-t730-past-m', r: 'half past seven', also: ['seven thirty'] }
    expect(sayNumbers(deck, [half]).map((x) => [x.price.r, x.also])).toEqual([['half past seven', ['seven thirty']]])
  })

  it.runIf(built?.drill)('every built set makes full rounds with four different answers', () => {
    for (const set of drillSets(built!)) {
      const rounds = makeRounds(drillNumbers(built!, set), seeded(3))
      expect(rounds.length, set).toBe(10)
      for (const r of rounds) expect(new Set(r.options.map((o) => o.display)).size, r.price.id).toBe(4)
    }
  })
})

describe('the search', () => {
  const look = (q: string) => {
    const r = search(deck, q)
    return { hits: r.sections.filter((s) => s.kind === 'hits').flatMap((s) => s.notes.map((n) => n.id)), close: r.sections.filter((s) => s.kind !== 'hits').flatMap((s) => s.notes.map((n) => n.id)), words: r.words.map((w) => w.r) }
  }

  it('knows a phrase by its everyday words, in English and in Khmer', () => {
    expect(look('receipt').hits).toEqual(['en-check'])
    expect(look('hold on').hits).toEqual(['en-wait'])
    expect(look('វិក្កយបត្រ').hits).toEqual(['en-check'])
    expect(look('រង់').hits).toEqual(['en-wait']) // while he's still typing it
  })

  it('takes the spellings of a Khmer word people use', () => {
    expect(oneSpelling('ឱ្យ')).toBe(oneSpelling('អោយ'))
    for (const q of ['ស្រលាញ់', 'ស្រឡាញ់']) expect(look(q)).toMatchObject({ hits: ['en-love'], words: ['love'] })
    for (const q of ['ជំរាបសួរ', 'ជម្រាបសួរ']) expect(look(q).hits).toEqual(['en-hello'])
  })

  it('finds a number by its figures', () => {
    const fifteen = { ...deck.notes[0], id: 'en-15', en: 'fifteen', r: 'fifteen', km: 'ដប់ប្រាំ (15)', words: [], pos: 90 }
    const thousand = { ...fifteen, id: 'en-1000', en: 'a thousand', r: 'a thousand', km: 'មួយពាន់ (1,000)', pos: 91 }
    const numbers = { ...deck, notes: [...deck.notes, fifteen, thousand] }
    const hits = (q: string) => search(numbers, q).sections.flatMap((s) => s.notes.map((n) => n.id))
    expect(hits('15')).toEqual(['en-15'])
    expect(hits('1000')).toEqual(['en-1000'])
    expect(hits('1')).toEqual([])
  })

  it('a heading on top is called that, not just begun like it', () => {
    const groups = ['ភ្លើង និងទឹក', 'ទៅណា ធ្វើអីមក', 'កក់បន្ទប់ និងតម្លៃ']
    const themes = [{ ...deck.themes[0], groups }]
    const notes = groups.map((group, i) => ({ ...deck.notes[0], id: `en-${i}`, theme: themes[0].id, group }))
    const place = (q: string) => findPlaces({ ...deck, themes, notes }, q, false)[0]?.group
    expect(place('ទឹក')).toBe(groups[0])
    expect(place('ទឹកកក')).toBeUndefined() // ice
    expect(place('ទៅណា')).toBeUndefined() // "where to", and the heading is "where have you been, doing what"
    expect(place('កក់បន្ទប់តាមទូរស័ព្ទ')).toBe(groups[2])
  })

  it('finds phrases by the words of a Khmer sentence that none has as it stands', () => {
    const note = (id: string, en: string, km: string, find?: string) => ({ ...deck.notes[0], id, en, r: en, km, find, words: [], pos: 90 })
    const guests = { ...deck, notes: [...deck.notes, note('en-angry', 'How do you handle an angry customer?', 'បើភ្ញៀវខឹង ធ្វើម៉េច?', 'ត្អូញត្អែរ'), note('en-guest', 'You have a guest', 'មានភ្ញៀវ')] }
    const first = (q: string) => search(guests, q).sections[0]?.notes[0]?.id
    expect(first('ភ្ញៀវត្អូញត្អែរ')).toBe('en-angry')
    // The question word at the end is said one way or the other.
    expect(first('មានភ្ញៀវទេ')).toBe('en-guest')
  })

  it('says which English word a Khmer word is', () => {
    expect(look('គ្រួសារ').words).toEqual(['family'])
    expect(look('បន្តិច').words).toEqual(['a moment'])
  })

  it('doesn’t turn a word it hasn’t got into another one', () => {
    for (const q of ['money', 'sorry for the late reply', 'your parents', 'salary', 'ធនាគារ']) expect(look(q), q).toEqual({ hits: [], close: [], words: [] })
    // A real typo is still understood.
    expect(look('famly').close).toEqual(['en-family'])
  })
})
