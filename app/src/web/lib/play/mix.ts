// Mix it up: new sentences from a frame he knows and words he knows.
import { ownWord, type Deck, type Pattern, type PatternSentence } from '@shared/content'
import { getNote } from '../content'
import { isForHim } from '../topics'
import type { Met } from './met'
import { freshFirst, ROUND, shuffle, type Rng } from './round'

/** A round is ten sentences from this many frames, three or four in a row from each. */
export const FRAMES = 3
export const PER_FRAME = { min: 3, max: 4 }

export interface Frame {
  pattern: Pattern
  /** Its sentences made only of words he has met. */
  items: PatternSentence[]
}

/** A made-up sentence by its id (a flag's `noteId`), with the frame it's from. The build names it after the sentence itself: changed since, and it isn't found. */
export function findSentence(deck: Pick<Deck, 'patterns'>, id: string): { pattern: Pattern; sentence: PatternSentence } | undefined {
  for (const pattern of deck.patterns ?? []) {
    const sentence = pattern.items.find((s) => s.id === id)
    if (sentence) return { pattern, sentence }
  }
}

/** The frames he has met, with the sentences he can say. Only those with enough for their part of a round. */
export const frames = (deck: Deck, met: Met): Frame[] =>
  (deck.patterns ?? [])
    .filter((p) => met.known.has(p.like))
    .map((pattern) => ({ pattern, items: pattern.items.filter((s) => s.words.every((w) => met.words.has(w.km))) }))
    .filter((f) => f.items.length >= PER_FRAME.min)

export function readyMix(deck: Deck, met: Met): boolean {
  const most = frames(deck, met)
    .map((f) => Math.min(f.items.length, PER_FRAME.max))
    .sort((a, b) => b - a)
    .slice(0, FRAMES)
  return most.length === FRAMES && most.reduce((sum, n) => sum + n, 0) >= ROUND
}

/** A word in the learner's own voice, like the sentences. */
export const wordAudio = (deck: Deck, km: string) => ownWord(deck, deck.lexicon[km])

/** Everything its rounds can play for him: the sentences, their words and the frames' tips. */
export const mixAudio = (deck: Deck, met: Met): string[] =>
  frames(deck, met).flatMap(({ pattern, items }) => [
    ...items.flatMap((s) => [s.audio, ...s.words.flatMap((w) => wordAudio(deck, w.km) ?? [])]),
    ...(pattern.tip ?? []).flatMap((s) => (!('t' in s) && s.audio) || []),
  ])

/** One question: a sentence, the frame it's from, and its place among the round's sentences from that frame (from 0). */
export interface MixItem {
  sentence: PatternSentence
  pattern: Pattern
  nth: number
}

/**
 * A round: three frames he hasn't had lately (of those, his topics' first, and other topics' last), and from each
 * three or four sentences in a row, again the ones he hasn't had lately first.
 */
export function dealMix(deck: Deck, met: Met, used: readonly string[], rng: Rng): MixItem[] {
  const all = frames(deck, met)
  const frameOf = new Map(all.flatMap((f) => f.items.map((s) => [s.id, f.pattern.id] as const)))
  const lately = used.flatMap((id) => frameOf.get(id) ?? [])
  const place = (f: Frame) => {
    if (lately.includes(f.pattern.id)) return 3
    const topic = getNote(deck, f.pattern.like)?.topic
    return !topic || !met.topics ? 1 : isForHim(topic, met.topics) ? 0 : 2
  }
  const order = freshFirst(
    all.map((f) => ({ ...f, id: f.pattern.id })),
    lately,
    rng,
  ).sort((a, b) => place(a) - place(b))
  // Ten is 4 + 3 + 3, so one of the three needs four.
  const long = order.find((f) => f.items.length >= PER_FRAME.max)
  const three = long ? [long, ...order.filter((f) => f !== long).slice(0, FRAMES - 1)] : order.slice(0, FRAMES)
  return shuffle(three, rng).flatMap(({ pattern, items }) => {
    const n = pattern === long?.pattern ? PER_FRAME.max : PER_FRAME.min
    const picked = freshFirst(items, used, rng).slice(0, n)
    return shuffle(picked, rng).map((sentence, nth) => ({ sentence, pattern, nth }))
  })
}

/** Which of the romanization's words (split at spaces) fill the slot: [first, how many]. A chip can be two of them ("ot te"). */
export function slotWords({ words, slot: [first, count] }: PatternSentence): [number, number] {
  const length = (from: number, to: number) => words.slice(from, to).reduce((sum, w) => sum + w.r.split(' ').length, 0)
  return [length(0, first), length(first, first + count)]
}
