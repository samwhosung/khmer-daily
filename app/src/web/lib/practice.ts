// Which new practice cards (decisions/0009) come today. The scheduler says which ones are ready;
// this puts them in the day's order. The same answers and day give the same cards on every device.
import type { CardState } from './scheduler'

export interface PracticeCandidate {
  state: CardState
  theme: string
  /** He missed the phrase lately, or keeps missing it. */
  hard: boolean
  /** He has known the phrase well for over a month. */
  easy: boolean
  /** Notes it shares its answer with: never two on one day. */
  notes: string[]
}

export interface PracticePlan {
  limit: number
  /** Conversations (turn cards) that still fit today, and whether one is due now. */
  turnsLeft: number
  turnDue: boolean
  /** Practice cards already started today, by theme. */
  themes: ReadonlyMap<string, number>
  /** Notes studied today. Picked cards add theirs. */
  touched: Set<string>
  /** Where his level starts, on the card order scale (0 = the beginning). */
  start: number
}

/** At most this many a day from one theme. */
const MAX_PER_THEME = 2
/** About one practice card in this many is a conversation, once there are any he can hold. */
const TURN_EVERY = 7

/** Whether a conversation is due, from what he had started before today. */
export const turnIsDue = (practice: number, turns: number) => turns < 1 + Math.floor(practice / TURN_EVERY)

/**
 * First what he lined up himself, then a conversation if one is due, then phrases he finds hard,
 * then the rest by usefulness, and last the ones he has known well for a month. Usefulness is deck
 * order, counted from where his level starts: phrases it skipped come nearest first, not from
 * hello. Conversations that aren't due only fill a day that would come up short.
 */
export function pickPractice(ready: PracticeCandidate[], plan: PracticePlan): CardState[] {
  const isTurn = (c: PracticeCandidate) => c.state.card.kind === 'turn'
  const distance = (c: PracticeCandidate) => Math.abs(c.state.card.order - plan.start)
  const rank = (c: PracticeCandidate) => (isTurn(c) ? 3 : c.hard ? 0 : c.easy ? 2 : 1)
  const sorted = [...ready].sort(
    (a, b) =>
      (b.state.prioritizedAt ?? -1) - (a.state.prioritizedAt ?? -1) ||
      rank(a) - rank(b) ||
      distance(a) - distance(b) ||
      a.state.card.order - b.state.card.order ||
      (a.state.card.id < b.state.card.id ? -1 : 1),
  )
  const themes = new Map(plan.themes)
  let turns = plan.turnsLeft
  const out: CardState[] = []
  const take = (c: PracticeCandidate): boolean => {
    if (out.length >= plan.limit || out.includes(c.state)) return false
    if (isTurn(c) && turns <= 0) return false
    if ((themes.get(c.theme) ?? 0) >= MAX_PER_THEME || c.notes.some((n) => plan.touched.has(n))) return false
    out.push(c.state)
    themes.set(c.theme, (themes.get(c.theme) ?? 0) + 1)
    if (isTurn(c)) turns--
    c.notes.forEach((n) => plan.touched.add(n))
    return true
  }
  for (const c of sorted) if (c.state.prioritized) take(c)
  if (plan.turnDue) for (const c of sorted) if (isTurn(c) && take(c)) break
  for (const c of sorted) take(c)
  return out
}
