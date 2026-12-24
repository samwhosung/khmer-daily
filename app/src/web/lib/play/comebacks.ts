// Comebacks: someone says a line to him, he answers fast.
import type { Deck, Note, Reply } from '@shared/content'
import { isForHim } from '../topics'
import type { Met } from './met'
import { freshFirst, ROUND, shuffle, type Rng } from './round'

export type Line = Note & { reply: Reply & { audio: string } }

/**
 * The lines he has met that have an answer of his (a reply practice card), with its sound. None of a
 * topic he didn't pick, also if he met it before he picked: a round is dealt to him, he doesn't choose it.
 */
export const lines = (deck: Deck, met: Met): Line[] =>
  deck.notes.filter((n): n is Line => met.notes.has(n.id) && isForHim(n.topic, met.topics) && n.practice?.reply !== undefined && !!n.reply?.audio && n.reply.by !== 'them')

/** An answer can fill at most every other place of a round, or it would come up twice in a row. */
const MAX_SAME = ROUND / 2

/**
 * Enough for a round without the same answer twice in a row: more lines with the same one than fit
 * don't count.
 */
export function readyComebacks(deck: Deck, met: Met): boolean {
  const answers = new Map<string, number>()
  for (const { reply } of lines(deck, met)) answers.set(reply.km, (answers.get(reply.km) ?? 0) + 1)
  return [...answers.values()].reduce((sum, n) => sum + Math.min(n, MAX_SAME), 0) >= ROUND
}

/** Where the teasing, flirting and small talk is, in both courses. */
const PLAYFUL: ReadonlySet<string> = new Set(['love', 'partner', 'reactions', 'friends', 'bar', 'family', 'smalltalk'])
/** How many of a round are from those at most, while there are others he hasn't had lately. */
const MOSTLY = 8

/**
 * A round: ten lines he hasn't had lately, mostly playful ones. The same answer at most twice (more
 * only when there aren't enough others), and never twice in a row.
 */
export function dealComebacks(deck: Deck, met: Met, used: readonly string[], rng: Rng): Line[] {
  const order = freshFirst(lines(deck, met), used, rng)
  const fresh = order.filter((l) => !used.includes(l.id))
  const playful = fresh.filter((l) => PLAYFUL.has(l.theme))
  const others = fresh.filter((l) => !PLAYFUL.has(l.theme))
  // A Set keeps the first place of each: the rest of the playful ones, then what he had longest ago.
  const wanted = [...new Set([...playful.slice(0, MOSTLY), ...others, ...order])]

  const picked = new Set<Line>()
  const times = new Map<string, number>()
  for (let most = 2; most <= MAX_SAME && picked.size < ROUND; most++)
    for (const l of wanted) {
      const n = times.get(l.reply.km) ?? 0
      if (picked.size === ROUND || picked.has(l) || n >= most) continue
      picked.add(l)
      times.set(l.reply.km, n + 1)
    }
  return apart(shuffle([...picked], rng))
}

/** The same lines in nearly the same order, but never the same answer twice in a row. */
function apart(round: Line[]): Line[] {
  const left = [...round]
  const out: Line[] = []
  while (left.length) {
    const last = out.at(-1)?.reply.km
    const count = (km: string) => left.filter((l) => l.reply.km === km).length
    // An answer with more than half of the places left has to come now, or it can't be kept apart.
    const next = left.find((l) => l.reply.km !== last && count(l.reply.km) * 2 > left.length) ?? left.find((l) => l.reply.km !== last) ?? left[0]
    left.splice(left.indexOf(next), 1)
    out.push(next)
  }
  return out
}
