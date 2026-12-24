import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Deck } from '@shared/content'
import { seeded } from '@web/lib/play/round'
import { guidesFor, makeSoundRounds, roundsAudio, scoreBySound, SOUND_ROUNDS, soundsOfNote, soundsOfWord, wordAudio } from '@web/lib/sounds'
import { deck } from './fixtures/deck'

const ids = (gs: { id: string }[]) => gs.map((g) => g.id)
const note = (id: string) => deck.notes.find((n) => n.id === id)!

describe('soundsOfNote', () => {
  it("unites its words' sounds in the deck's priority order, at most three", () => {
    // ខ្ញុំ ចង់ បាន ទឹក: only ទឹក is in the fixture lexicon.
    expect(ids(soundsOfNote(deck, { id: 'x', r: '', km: 'ស្រួល ណាស់', words: note('so-comfy').words }))).toEqual(['clusters-no-uh', 'gliding-vowels', 'final-h'])
    expect(ids(soundsOfNote(deck, { id: 'x', r: '', km: 'សុខ ស្រួល ទឹក', words: ['សុខ', 'ស្រួល', 'ទឹក'].map((km) => ({ km, r: '', g: '' })) }))).toEqual([
      'puff-or-no-puff',
      'clusters-no-uh',
      'gliding-vowels',
    ])
  })

  it('takes a one-word note’s own Khmer as its word', () => {
    expect(ids(soundsOfNote(deck, note('water')))).toEqual(['puff-or-no-puff', 'final-stops', 'eu-vowel'])
    expect(ids(soundsOfNote(deck, { id: 'x', r: '', km: 'ទឹក?', words: [] }))).toEqual(['puff-or-no-puff', 'final-stops', 'eu-vowel'])
  })

  it('is empty for words without sounds, and for a deck without guides', () => {
    expect(soundsOfNote(deck, note('thanks'))).toEqual([])
    expect(soundsOfNote({ ...deck, sounds: undefined }, note('water'))).toEqual([])
    expect(soundsOfWord(deck, 'អរគុណ')).toEqual([])
    expect(ids(soundsOfWord(deck, 'សុខ'))).toEqual(['final-stops'])
  })

  it('drops ids the deck has no guide for', () => {
    expect(ids(guidesFor(deck, ['nope', 'final-h']))).toEqual(['final-h'])
  })
})

describe('makeSoundRounds', () => {
  it('drills one sound: its pairs only, both voices and both words mixed, never the same pair twice in a row', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const rounds = makeSoundRounds(deck, 'puff-or-no-puff', SOUND_ROUNDS, seeded(seed))
      expect(rounds).toHaveLength(SOUND_ROUNDS)
      for (const [i, r] of rounds.entries()) {
        expect(r.sound.id).toBe('puff-or-no-puff')
        expect(r.pair.id).toMatch(/^snd-puff-or-no-puff-/)
        if (i > 0) expect(r.pair.id).not.toBe(rounds[i - 1].pair.id)
        expect(r.options).toHaveLength(2)
        expect(new Set(r.options)).toEqual(new Set([r.pair.a, r.pair.b]))
        expect(r.options[r.answer]).toBe(r.pair[r.target])
        expect(r.audio).toBe(wordAudio(r.pair[r.target], r.voice))
      }
      expect(rounds.filter((r) => r.voice === 'm')).toHaveLength(SOUND_ROUNDS / 2)
      expect(rounds.filter((r) => r.target === 'a')).toHaveLength(SOUND_ROUNDS / 2)
    }
  })

  it('shuffles which side the answer is on', () => {
    const rounds = makeSoundRounds(deck, null, 40, seeded(3))
    const firsts = rounds.filter((r) => r.answer === 0).length
    expect(firsts).toBeGreaterThan(5)
    expect(firsts).toBeLessThan(35)
  })

  it('mixes every sound that has pairs when no sound is given, evenly', () => {
    const rounds = makeSoundRounds(deck, null, 15, seeded(7))
    const count = (id: string) => rounds.filter((r) => r.sound.id === id).length
    expect(count('puff-or-no-puff')).toBe(5)
    expect(count('final-stops')).toBe(5)
    expect(count('gliding-vowels')).toBe(5)
    for (let i = 1; i < rounds.length; i++) expect(rounds[i].pair.id).not.toBe(rounds[i - 1].pair.id)
  })

  it('repeats a lone pair rather than coming up short', () => {
    const rounds = makeSoundRounds(deck, 'gliding-vowels', 4, seeded(1))
    expect(rounds.map((r) => r.pair.id)).toEqual(Array(4).fill('snd-gliding-vowels-1'))
  })

  it('is reproducible from a seed', () => {
    const a = makeSoundRounds(deck, null, 16, seeded(42))
    const b = makeSoundRounds(deck, null, 16, seeded(42))
    expect(a.map((r) => [r.pair.id, r.target, r.voice, r.answer])).toEqual(b.map((r) => [r.pair.id, r.target, r.voice, r.answer]))
  })

  it('has no rounds for a sound without pairs, or a deck without sounds', () => {
    expect(makeSoundRounds(deck, 'rhythm', 16, seeded(1))).toEqual([])
    expect(makeSoundRounds(deck, 'nope', 16, seeded(1))).toEqual([])
    expect(makeSoundRounds({ ...deck, sounds: undefined }, null, 16, seeded(1))).toEqual([])
  })

  it('lists the session audio: each word played and both words in its voice', () => {
    const rounds = makeSoundRounds(deck, 'puff-or-no-puff', 16, seeded(5))
    const files = roundsAudio(rounds)
    for (const r of rounds) {
      expect(files).toContain(r.audio)
      for (const o of r.options) expect(files).toContain(wordAudio(o, r.voice))
    }
    expect(new Set(files).size).toBe(files.length)
  })
})

describe('scoreBySound', () => {
  it('counts right answers per sound, skipping rounds not answered', () => {
    const rounds = makeSoundRounds(deck, null, 6, seeded(2))
    const answers = rounds.map((r, i) => (i === 5 ? null : i % 2 ? 1 - r.answer : r.answer))
    const scores = scoreBySound(rounds, answers)
    expect(scores.reduce((n, s) => n + s.total, 0)).toBe(5)
    expect(scores.reduce((n, s) => n + s.right, 0)).toBe(3)
  })
})

// The real deck, once deck/build.py has written its sounds (skipped before the first build).
const real = new URL('../../content/deck.json', import.meta.url)
const built = existsSync(real) ? (JSON.parse(readFileSync(real, 'utf8')) as Deck) : null
describe.skipIf(!built?.sounds?.length)('the built deck', () => {
  it('makes a full drill per sound with pairs and for all sounds, with stable pair ids', () => {
    const d = built!
    expect(d.sounds!.at(-1)!.id).toBe('rhythm')
    for (const s of d.sounds!) {
      for (const p of s.pairs) expect(p.id).toMatch(new RegExp(`^snd-${s.id}-\\d+$`))
      if (s.pairs.length) expect(makeSoundRounds(d, s.id, SOUND_ROUNDS, seeded(1))).toHaveLength(SOUND_ROUNDS)
    }
    expect(makeSoundRounds(d, null, SOUND_ROUNDS, seeded(1))).toHaveLength(SOUND_ROUNDS)
  })

  it('every note gets at most three known sounds', () => {
    const d = built!
    const known = new Set(d.sounds!.map((s) => s.id))
    for (const n of d.notes) {
      const s = soundsOfNote(d, n)
      expect(s.length).toBeLessThanOrEqual(3)
      for (const g of s) expect(known.has(g.id)).toBe(true)
    }
  })
})
