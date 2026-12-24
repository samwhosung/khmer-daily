import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import type { Deck, Note, PatternSentence } from '@shared/content'
import { adultWords, withoutAdult } from '@web/lib/adult'
import { countHidden, deckStore } from '@web/lib/content'
import { fillSettings, resetSettings } from '@web/lib/settings'
import { deck, dialogue } from './fixtures/deck'

const w = (km: string) => ({ km, r: km, g: km })
const extra = (n: Partial<Note> & Pick<Note, 'id'>): Note => ({ ...deck.notes[1], theme: 'bedroom', ...n })

const sentence = (id: string, km: string): PatternSentence => ({ id, km, r: id, en: id, slot: [0, 1], words: [w(km)], audio: '' })
const full: Deck = {
  ...deck,
  themes: [...deck.themes, { id: 'bedroom', label: 'Bedroom', emoji: '🌙' }],
  lexicon: { ...deck.lexicon, ថើប: w('ថើប') },
  notes: [
    ...deck.notes.map((n) =>
      n.id === 'thanks'
        ? { ...n, also: ['kiss', 'hello'], same: ['kiss'], lead: { say: 'to her', answers: 'kiss' } }
        : n.id === 'massage-good'
          ? { ...n, reply: { ...n.reply!, noteId: 'kiss' }, practice: { reply: 40, scene: 41 } }
          : n,
    ),
    { ...dialogue, lines: dialogue.lines!.map((l) => ({ ...l, noteId: 'kiss' })) },
    extra({ id: 'kiss', pos: 20, adult: true, words: [w('ថើប'), w('ស្រួល')] }),
    extra({ id: 'damn', pos: 21, theme: 'basics', adult: true }),
  ],
  packs: [
    { id: 'night', emoji: '', title: '', blurb: '', cover: 'kiss', notes: ['kiss', 'hello'] },
    { id: 'only', emoji: '', title: '', blurb: '', cover: 'kiss', notes: ['kiss'] },
    { id: 'bed', emoji: '', title: '', blurb: '', cover: 'hello', notes: ['hello'], adult: true },
  ],
  patterns: [
    { id: 'want', en: 'I want to _', r: 'jong _', like: 'thanks', items: [sentence('eat', 'ញ៉ាំ'), sentence('kiss', 'ថើប')] },
    { id: 'bed', en: 'Come _', r: 'mok _', like: 'kiss', items: [sentence('eat', 'ញ៉ាំ')] },
  ],
}

describe('withoutAdult', () => {
  const d = withoutAdult(full)
  const get = (id: string) => d.notes.find((n) => n.id === id)!

  it('leaves the phrases out, and everything that points at them', () => {
    expect(d.notes.some((n) => n.adult)).toBe(false)
    expect(d.notes).toHaveLength(full.notes.length - 2)
    expect(JSON.stringify(d)).not.toContain('kiss')
    expect(get('thanks')).toMatchObject({ also: ['hello'], same: [], lead: { say: 'to her' } })
    // The reply is the hidden phrase, word for word: it goes, and its practice card with it.
    expect(get('massage-good').reply).toBeUndefined()
    expect(get('massage-good').practice).toEqual({ scene: 41 })
    expect(d.packs).toEqual([{ ...full.packs![0], cover: 'hello', notes: ['hello'] }])
  })

  it('leaves out the practice sentences built from them', () => {
    expect(d.patterns!.map((p) => [p.id, p.items.map((i) => i.id)])).toEqual([['want', ['eat']]])
  })

  it('leaves out the themes and words only they use', () => {
    expect(d.themes.map((t) => t.id)).toEqual(deck.themes.map((t) => t.id))
    expect([...adultWords(full)]).toEqual(['ថើប'])
    expect(d.lexicon).toEqual(deck.lexicon)
  })

  it('keeps a word a conversation says', () => {
    const said = { ...full, notes: full.notes.map((n) => (n.lines ? { ...n, lines: [{ ...n.lines[0], km: 'បាទ ថើប?' }] } : n)) }
    expect(adultWords(said).size).toBe(0)
    // As the build writes it: no spaces between the words, but each one listed.
    const written = { ...full, notes: full.notes.map((n) => (n.lines ? { ...n, lines: [{ ...n.lines[0], km: 'បាទថើប', words: [w('បាទ'), w('ថើប')] }] } : n)) }
    expect(withoutAdult(written).lexicon['ថើប']).toBeDefined()
  })

  it('is the same object every time, and the deck itself with nothing to hide', () => {
    expect(withoutAdult(full)).toBe(d)
    expect(withoutAdult(deck)).toBe(deck)
  })

  it('changes nothing in the deck it was given', () => {
    expect(full.notes.find((n) => n.id === 'massage-good')!.practice).toEqual({ reply: 40, scene: 41 })
  })
})

describe('countHidden', () => {
  afterEach(() => {
    deckStore.set({ deck: null, error: null })
    resetSettings()
  })

  it('switch off: the adult phrases that match, and no others', () => {
    expect(countHidden(() => true)).toBe(0) // no deck yet
    deckStore.set({ deck: full, error: null })
    fillSettings({ adult: false })
    expect(countHidden(() => true)).toBe(2)
    expect(countHidden((n) => n.id === 'kiss')).toBe(1)
    expect(countHidden((n) => n.id === 'hello')).toBe(0)
  })

  it('switch on: nothing is hidden', () => {
    deckStore.set({ deck: full, error: null })
    fillSettings({ adult: true })
    expect(countHidden(() => true)).toBe(0)
  })
})
