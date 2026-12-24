// Pictures: a voice says a line, he taps its drawing out of four.
import { isDialogue, type Deck, type Note } from '@shared/content'
import { wordsOf, type Met } from './met'
import { freshFirst, ROUND, shuffle, type Rng } from './round'

/** The phrases he has met whose drawing says it without words (ArtFile.clear). */
export const targets = (deck: Deck, met: Met, clear: ReadonlySet<string>): Note[] =>
  deck.notes.filter((n) => met.notes.has(n.id) && clear.has(n.id) && !isDialogue(n))

export const readyPictures = (deck: Deck, met: Met, clear: ReadonlySet<string>): boolean => targets(deck, met, clear).length >= ROUND

export interface Question {
  note: Note
  /** The four drawings, `note` among them, in the order they show. */
  options: Note[]
}

const WRONG = 3
/** A word in more phrases than this ("te", "knyom", "this") doesn't make two of them easy to mix up. */
const COMMON = 40
/** Two drawings that share more of their shapes than this look the same. */
const ALIKE = 0.7

/** A drawing's shapes. The groups around them only move them; a number's digits are its shape. */
const shapesOf = (svg: string): Set<string> => new Set(svg.match(/<text\b[^>]*>[^<]*|<(?!g\b)\w[^>]*>/g))

/** How much of the drawing with more shapes is also in the other one, 0 to 1. */
export function likeness(a: string, b: string): number {
  const [x, y] = [shapesOf(a), shapesOf(b)]
  return [...x].filter((s) => y.has(s)).length / Math.max(x.size, y.size, 1)
}

/** The English without what tells two senses apart: "Back (of the body)" is "back". */
const plain = (en: string) =>
  en
    .replace(/\([^)]*\)/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase()

/**
 * Who he's talking to and small words that only color a line: bong, oun, haey, na, nah, m'leh, neung.
 * In English Daily "please" and what you call someone: "Yes, please" fits the drawing of "Yes".
 * Listed by hand, because other common ones (ot "not", nih "this", te "?") do change what's meant.
 */
const LIGHT: ReadonlySet<string> = new Set(['បង', 'អូន', 'ហើយ', 'ណា', 'ណាស់', 'ម្ល៉េះ', 'ហ្នឹង', 'please', 'honey', 'sir', "ma'am"])

/** Light next to other words, but a line of its own too: "No, thanks" fits the drawing of "No". */
const THANKS: ReadonlySet<string> = new Set(['អរគុណ', 'thanks'])

/** What's left of a line without those: the same for "nyam bai nov?" and "oun nyam bai nov?". Empty for "bong" alone. */
const core = (n: Note) => {
  const words = wordsOf(n).filter((w) => !LIGHT.has(w))
  const rest = words.filter((w) => !THANKS.has(w))
  return (rest.length ? rest : words).join(' ')
}

/** Whether the line would fit both drawings: they mean the same, work in the same moment, or differ only in light words. */
export const bothRight = (a: Note, b: Note): boolean => {
  const names = (x: Note, y: Note) => !!x.same?.includes(y.id) || !!x.also?.includes(y.id)
  return a.km === b.km || plain(a.en) === plain(b.en) || names(a, b) || names(b, a) || (core(a) !== '' && core(a) === core(b))
}

/**
 * A round: ten phrases he hasn't had lately, each with three wrong drawings he could really confuse:
 * phrases with one of its words, then its theme, then any; each time ones he has met first. Only clear
 * drawings, so that no wrong one could pass for the answer. `svg` gives a phrase's drawing.
 */
export function dealPictures(
  { deck, met, clear, svg }: { deck: Deck; met: Met; clear: ReadonlySet<string>; svg: (id: string) => string | undefined },
  used: readonly string[],
  rng: Rng,
): Question[] {
  const phrases = deck.notes.filter((n) => !isDialogue(n))
  const words = new Map(phrases.map((n) => [n.id, new Set(wordsOf(n))]))
  const times = new Map<string, number>()
  for (const ws of words.values()) for (const w of ws) times.set(w, (times.get(w) ?? 0) + 1)
  const drawn = phrases.filter((n) => clear.has(n.id) && !met.hidden.has(n.id) && svg(n.id))

  const question = (note: Note): Question | null => {
    const telling = [...words.get(note.id)!].filter((w) => times.get(w)! <= COMMON)
    const rank = (n: Note) => {
      const close = telling.some((w) => words.get(n.id)!.has(w)) ? 0 : n.theme === note.theme ? 2 : 4
      return close + (met.notes.has(n.id) ? 0 : 1)
    }
    const ranked = shuffle(drawn, rng)
      .map((n) => ({ n, rank: rank(n) }))
      .sort((a, b) => a.rank - b.rank)
    const options = [note]
    for (const { n } of ranked) {
      if (options.length > WRONG) break
      if (n.id === note.id || bothRight(n, note)) continue
      if (options.every((o) => likeness(svg(o.id)!, svg(n.id)!) <= ALIKE)) options.push(n)
    }
    return options.length > WRONG ? { note, options: shuffle(options, rng) } : null
  }

  const round: Question[] = []
  for (const note of freshFirst(targets(deck, met, clear), used, rng)) {
    if (round.length === ROUND) break
    const q = svg(note.id) ? question(note) : null
    if (q) round.push(q)
  }
  return shuffle(round, rng)
}
