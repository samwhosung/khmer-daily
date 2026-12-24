// Sounds, the pronunciation coach: which tricky sounds a phrase has, and
// the ear drill's rounds. Pure functions (no state, no events, no sync), except the per-device
// best scores at the bottom; the screens are routes/Sounds.tsx and routes/SoundDrill.tsx.
import { wordKeys, type Deck, type Note, type PairWord, type SoundGuide, type SoundPair } from '@shared/content'
import { shuffle, type Rng } from './play/round'

export const SOUND_ROUNDS = 16
/** How many tricky sounds a word or phrase shows, at most. */
export const MAX_NOTE_SOUNDS = 3

export type Voice = 'f' | 'm'

export interface SoundRound {
  pair: SoundPair
  /** The guide the pair belongs to. */
  sound: SoundGuide
  /** Which word of the pair plays. */
  target: 'a' | 'b'
  voice: Voice
  /** The two answer buttons, in a random order; options[answer] is the word that played. */
  options: PairWord[]
  answer: number
  /** The file this round plays. */
  audio: string
}

/** A pair word's audio in a voice. */
export const wordAudio = (w: PairWord, voice: Voice) => (voice === 'm' ? w.audioM : w.audio)

export const findSound = (deck: Deck | null | undefined, id: string | undefined): SoundGuide | undefined =>
  id ? deck?.sounds?.find((s) => s.id === id) : undefined

/** The guides for a list of sound ids, in the deck's priority order, at most `max`; unknown ids drop out. */
export function guidesFor(deck: Deck, ids: Iterable<string>, max = MAX_NOTE_SOUNDS): SoundGuide[] {
  const want = new Set(ids)
  return (deck.sounds ?? []).filter((s) => want.has(s.id)).slice(0, max)
}

/** The tricky sounds of one lexicon word (empty when it has none or isn't in the lexicon). */
export const soundsOfWord = (deck: Deck, km: string): SoundGuide[] => guidesFor(deck, deck.lexicon[km]?.sounds ?? [])

/** The tricky sounds of a phrase: every sound its words have, in priority order, at most three. */
export const soundsOfNote = (deck: Deck, note: Pick<Note, 'id' | 'km' | 'r' | 'words'>): SoundGuide[] =>
  guidesFor(
    deck,
    wordKeys(note).flatMap((w) => deck.lexicon[w]?.sounds ?? []),
  )

/** `n` values, as close to half and half as `n` allows, in a random order. */
const balanced = <T>(x: T, y: T, n: number, rng: Rng): T[] =>
  shuffle(
    Array.from({ length: n }, (_, i) => (i % 2 ? y : x)),
    rng,
  )

/**
 * The pairs for `n` rounds: from one sound, or (null) from every sound in turn so no one sound
 * crowds out the rest. Each sound's pairs come shuffled and repeat only once all were used;
 * the same pair never comes twice in a row (unless there is only one).
 */
function pickPairs(sounds: SoundGuide[], n: number, rng: Rng): { pair: SoundPair; sound: SoundGuide }[] {
  const groups = shuffle(
    sounds.filter((s) => s.pairs.length),
    rng,
  ).map((sound) => ({ sound, queue: [] as SoundPair[] }))
  if (!groups.length) return []
  const out: { pair: SoundPair; sound: SoundGuide }[] = []
  let order = groups
  for (let i = 0; i < n; i++) {
    if (i > 0 && i % groups.length === 0) {
      // A new round of every sound; the one that just came doesn't open it.
      const lastGroup = order[order.length - 1]
      order = shuffle(groups, rng)
      if (order.length > 1 && order[0] === lastGroup) [order[0], order[1]] = [order[1], order[0]]
    }
    const g = order[i % groups.length]
    const prev = out[out.length - 1]?.pair
    if (!g.queue.length) g.queue = shuffle(g.sound.pairs, rng)
    if (g.queue[0] === prev) {
      // Refill early or swap with the next one, so it doesn't come straight back.
      if (g.queue.length === 1 && g.sound.pairs.length > 1) g.queue = shuffle(g.sound.pairs, rng)
      if (g.queue[0] === prev && g.queue.length > 1) [g.queue[0], g.queue[1]] = [g.queue[1], g.queue[0]]
    }
    out.push({ pair: g.queue.shift()!, sound: g.sound })
  }
  return out
}

/**
 * The ear drill's rounds: hear one word of a minimal pair, pick it from the two. Both voices
 * and both words of a pair come up about equally often, mixed.
 */
export function makeSoundRounds(deck: Deck, soundId: string | null, n = SOUND_ROUNDS, rng: Rng = Math.random): SoundRound[] {
  const all = deck.sounds ?? []
  const sounds = soundId === null ? all : all.filter((s) => s.id === soundId)
  const picked = pickPairs(sounds, n, rng)
  const voices = balanced<Voice>('f', 'm', picked.length, rng)
  const targets = balanced<'a' | 'b'>('a', 'b', picked.length, rng)
  return picked.map(({ pair, sound }, i) => {
    const target = targets[i]
    const voice = voices[i]
    const options = rng() < 0.5 ? [pair.a, pair.b] : [pair.b, pair.a]
    const word = pair[target]
    return { pair, sound, target, voice, options, answer: options.indexOf(word), audio: wordAudio(word, voice) }
  })
}

/** Every file a drill session can play: each round's word, and both words in its voice to compare after. */
export const roundsAudio = (rounds: SoundRound[]): string[] => [
  ...new Set(rounds.flatMap((r) => [r.audio, ...r.options.map((o) => wordAudio(o, r.voice))])),
]

export interface SoundScore {
  sound: SoundGuide
  right: number
  total: number
}

/** Right answers per sound, in the order the sounds first came up. */
export function scoreBySound(rounds: SoundRound[], answers: (number | null)[]): SoundScore[] {
  const by = new Map<string, SoundScore>()
  rounds.forEach((r, i) => {
    if (answers[i] === null || answers[i] === undefined) return
    const s = by.get(r.sound.id) ?? { sound: r.sound, right: 0, total: 0 }
    s.total++
    if (answers[i] === r.answer) s.right++
    by.set(r.sound.id, s)
  })
  return [...by.values()]
}

// ---------------------------------------------------------------- best scores (this device)

const BEST_KEY = 'kd-sound-best'
/** The best-score key of the all-sounds drill. */
export const ALL_SOUNDS = '*'

export type BestScores = Record<string, { right: number; total: number }>

/** The best ear-drill score per sound id (ALL_SOUNDS for the mixed drill) on this device; empty if storage is off. */
export function loadBest(): BestScores {
  try {
    const v = JSON.parse(localStorage.getItem(BEST_KEY) ?? '{}') as unknown
    return v && typeof v === 'object' ? (v as BestScores) : {}
  } catch {
    return {}
  }
}

/** Keep a score if it beats the one stored (by share right). Never throws. */
export function saveBest(key: string, right: number, total: number): void {
  if (!total) return
  try {
    const all = loadBest()
    const old = all[key]
    if (old && old.total && old.right / old.total >= right / total) return
    all[key] = { right, total }
    localStorage.setItem(BEST_KEY, JSON.stringify(all))
  } catch {
    // Storage disabled: the score just isn't remembered.
  }
}
