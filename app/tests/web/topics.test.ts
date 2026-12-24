import { describe, expect, it } from 'vitest'
import { ownVoice, ownWord, type Deck, type Pack } from '@shared/content'
import { withoutAdult } from '@web/lib/adult'
import { pickedTopics, splitPacks, splitThemes, topicsOf } from '@web/lib/topics'
import { yesWords } from '@web/lib/yes'
import { deck as tiny } from './fixtures/deck'

const pack = (id: string, topic?: string): Pack => ({ id, emoji: '', title: id, blurb: '', cover: 'hello', notes: ['hello'], ...(topic && { topic }) })
const theme = (id: string) => ({ id, emoji: '', label: id })
const note = (id: string, theme: string, topic?: string) => ({ ...tiny.notes[0], id, theme, ...(topic && { topic }) })
const deck: Deck = {
  ...tiny,
  topics: [
    { id: 'school', emoji: '🏫', title: 'Teaching', blurb: '' },
    { id: 'night', emoji: '🍻', title: 'Nights out', blurb: '', adult: true },
  ],
  themes: ['food', 'school', 'bar', 'mixed'].map(theme),
  notes: [
    note('a', 'food'),
    note('b', 'school', 'school'),
    note('c', 'school', 'school'),
    note('c2', 'school', 'school'),
    note('d', 'school'), // one for everyone in a topic's theme
    note('e', 'bar', 'night'),
    note('f', 'mixed'),
    note('g', 'mixed'),
    note('h', 'mixed', 'night'),
  ],
  packs: [pack('eating'), pack('bars', 'night'), pack('class', 'school')],
}
const ids = (x: { mine: { id: string }[]; more: { id: string }[] }) => [x.mine.map((t) => t.id), x.more.map((t) => t.id)]

describe('themes and sets by topic', () => {
  it('his topics’ first, then everyone’s, the others apart, each in the deck’s order', () => {
    expect(ids(splitThemes(deck, ['school']))).toEqual([['school', 'food', 'mixed'], ['bar']])
    expect(ids(splitPacks(deck, ['school']))).toEqual([['class', 'eating'], ['bars']])
    expect(ids(splitThemes(deck, []))).toEqual([['food', 'mixed'], ['school', 'bar']])
  })

  it('a theme that is only half a topic’s is still everyone’s, and his if he picked that topic', () => {
    const family = { ...deck, themes: [...deck.themes, theme('family')], notes: [...deck.notes, note('i', 'family'), note('j', 'family', 'school'), note('k', 'family', 'school')] }
    expect(ids(splitThemes(family, ['night']))).toEqual([['bar', 'mixed', 'food', 'family'], ['school']])
    expect(ids(splitThemes(family, ['school']))[0].slice(0, 2)).toEqual(['school', 'family'])
  })

  it('nothing moves for someone who was never asked, or in a deck without topics', () => {
    expect(ids(splitThemes(deck, undefined))).toEqual([['food', 'school', 'bar', 'mixed'], []])
    expect(ids(splitPacks(deck, undefined))).toEqual([['eating', 'bars', 'class'], []])
    const none = { ...deck, topics: undefined }
    expect(splitPacks(none, []).more).toEqual([])
    expect(splitThemes(none, []).more).toEqual([])
    expect(topicsOf(none)).toEqual([])
  })

  it('a topic that left the deck is no longer picked, and an 18+ one needs the switch', () => {
    expect(pickedTopics(deck, ['night', 'gone', 'school']).map((t) => t.id)).toEqual(['school', 'night'])
    expect(topicsOf(withoutAdult({ ...deck, notes: deck.notes.map((n) => (n.topic === 'night' ? { ...n, adult: true } : n)) })).map((t) => t.id)).toEqual(['school'])
  })
})

describe('the learner’s own voice', () => {
  const word = { audio: 'f.mp3', audioM: 'm.mp3' }
  it('a man’s, or a woman’s in her deck', () => {
    expect([ownVoice({}), ownWord({}, word)]).toEqual(['m', 'm.mp3'])
    expect([ownVoice({ learner: 'woman' }), ownWord({ learner: 'woman' }, word)]).toEqual(['f', 'f.mp3'])
    expect(ownWord({}, { audio: 'f.mp3' })).toBe('f.mp3')
    expect(ownWord({}, undefined)).toBeUndefined()
  })

  it('baat in a man’s voice, jaa in a woman’s, whoever is asking', () => {
    const lexicon = { បាទ: { km: 'បាទ', r: 'baat', g: 'yes', ...word }, ចាស: { km: 'ចាស', r: 'jaa', g: 'yes', audio: 'jaa-f.mp3', audioM: 'jaa-m.mp3' } }
    expect(yesWords({ lexicon })).toEqual({ man: { r: 'baat', audio: 'm.mp3' }, woman: { r: 'jaa', audio: 'jaa-f.mp3' } })
    expect(yesWords({ lexicon: {} })).toEqual({ man: { r: 'baat' }, woman: { r: 'jaa' } })
  })
})
