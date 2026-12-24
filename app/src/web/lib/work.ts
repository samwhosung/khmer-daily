// What a day or a session is made of, in the one unit he thinks in: phrases, never cards or answers.
// Today says it before (workLeft), the end of the session after (workDone): the same phrases, counted the
// same way, so the two agree when he did just that.
import { isPracticeKind } from '@shared/content'
import type { CardState } from './scheduler'

/** Each phrase counts once, under the first of these that fits. */
export interface Work {
  /** Never met before: neither heard nor said. */
  new: number
  /** Heard before, said for the first time. */
  say: number
  review: number
  /** Practice cards (reply, scene, your turn: decisions/0009): a situation, not a phrase. */
  practice: number
}

type States = ReadonlyMap<string, CardState>
type Sort = 'new' | 'say' | 'review'

/**
 * `cards`: what's asked of him, or what he did. `fresh`: whether a card is (or was) new at that point.
 * A phrase is new when all its cards are.
 */
function count(cards: Iterable<CardState>, states: States, fresh: (s: CardState) => boolean): Work {
  const sorts = new Map<string, Sort>()
  let practice = 0
  for (const s of cards) {
    const { noteId, kind } = s.card
    if (isPracticeKind(kind)) {
      practice++
      continue
    }
    const both = (['listen', 'say'] as const).flatMap((k) => states.get(`${noteId}:${k}`) ?? [])
    if (both.every(fresh)) sorts.set(noteId, 'new')
    else if (kind === 'say' && fresh(s)) sorts.set(noteId, 'say')
    else if (!sorts.has(noteId)) sorts.set(noteId, 'review')
  }
  const of = (sort: Sort) => [...sorts.values()].filter((x) => x === sort).length
  return { new: of('new'), say: of('say'), review: of('review'), practice }
}

/** What's in these cards (a queue). */
export const workLeft = (cards: Iterable<CardState>, states: States): Work => count(cards, states, (s) => s.introducedAt === null)

/** What he did since then (a session's start), from his answers. */
export const workDone = (states: States, since: number): Work =>
  count(
    [...states.values()].filter((s) => (s.history.at(-1)?.at ?? -1) >= since),
    states,
    (s) => s.introducedAt === null || s.introducedAt >= since,
  )

/** Phrases and situations together: "Learn 5 more", "Do all 104". */
export const total = (w: Work): number => w.new + w.say + w.review + w.practice

/** Different phrases among these cards: "2 phrases come back in a few minutes". */
export const phrasesIn = (cards: Iterable<{ noteId: string }>): number => new Set([...cards].map((c) => c.noteId)).size
