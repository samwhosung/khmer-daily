// How much of today is left: the answers still to give, and how long they'll take at his own pace.
import type { Settings } from '@shared/api'
import { cardId, isDialogue, isPracticeKind, type CardKind, type Deck } from '@shared/content'
import { dayStart, daysBefore } from './day'
import type { CardState } from './scheduler'

/** A conversation to listen to takes far longer than a phrase, so it has its own pace. */
type Pace = Record<CardKind | 'dialogue', number>

/** Seconds per answer until he has MIN_ANSWERS of a kind to go by. */
const DEFAULT_SECONDS: Pace = { listen: 12, say: 12, dialogue: 40, reply: 15, scene: 20, turn: 100 }
/** And per phrase he has never met: the first look isn't an answer, but he listens and says it. */
const LOOK_SECONDS = 12
const MIN_ANSWERS = 5
const PACE_DAYS = 14

/** Answers this card still needs today if all goes well: a phrase learns in two steps, a practice card has none. */
function answersFor(s: CardState): number {
  if (isPracticeKind(s.card.kind)) return 1
  if (s.phase === 'new') return 2
  return s.phase === 'learning' && s.learningStep === 0 ? 2 : 1
}

/** Answers still to give, for the session's bar: every Got it makes it one less, whatever the card. Never shown as a number (work.ts counts phrases). */
export const answersLeft = (cards: readonly CardState[]): number => cards.reduce((n, c) => n + answersFor(c), 0)

/** For the time: a new phrase has its steps, and some answers are misses. */
const ANSWERS = { new: 3, firstStep: 2, review: 1.15 }

/**
 * The usual time of one answer: the average, with every answer counted as at most three times the
 * median. The median alone would promise too little (a few cards always take much longer), and a
 * plain average would count the phone lying on the table.
 */
function usualSeconds(ms: number[]): number {
  const sorted = [...ms].sort((a, b) => a - b)
  const cap = 3 * sorted[sorted.length >> 1]
  return sorted.reduce((sum, x) => sum + Math.min(x, cap), 0) / sorted.length / 1000
}

function answersExpected(s: CardState): number {
  if (isPracticeKind(s.card.kind)) return 1
  if (s.phase === 'new') return ANSWERS.new
  if (s.phase === 'learning') return s.learningStep === 0 ? ANSWERS.firstStep : 1
  return s.phase === 'review' ? ANSWERS.review : 1
}

/** Whole minutes for `cards`, at his pace over the two weeks up to the last day he studied (after a break he isn't a stranger). At least 1. */
export function estimateMinutes(deck: Deck, states: Map<string, CardState>, cards: CardState[], settings: Settings, now: number): number {
  const dialogues = new Set(deck.notes.filter(isDialogue).map((n) => n.id))
  const kindOf = (s: CardState): keyof Pace => (s.card.kind === 'listen' && dialogues.has(s.card.noteId) ? 'dialogue' : s.card.kind)
  const today = dayStart(now, settings)
  let last = 0
  for (const s of states.values()) last = Math.max(last, s.history.findLast((h) => h.at < today)?.at ?? 0)
  const since = daysBefore(dayStart(last, settings), PACE_DAYS - 1, settings)
  const times = new Map<keyof Pace, number[]>()
  for (const s of states.values()) {
    for (let i = s.history.length - 1; i >= 0 && s.history[i].at >= since; i--) {
      if (!s.history[i].durationMs) continue
      const kind = kindOf(s)
      const list = times.get(kind)
      if (list) list.push(s.history[i].durationMs)
      else times.set(kind, [s.history[i].durationMs])
    }
  }
  const pace = { ...DEFAULT_SECONDS }
  for (const [kind, ms] of times) if (ms.length >= MIN_ANSWERS) pace[kind] = usualSeconds(ms)
  const unmet = new Set(
    cards
      .filter((s) => s.phase === 'new' && !isPracticeKind(s.card.kind) && !dialogues.has(s.card.noteId))
      .map((s) => s.card.noteId)
      .filter((id) => (['listen', 'say'] as const).every((kind) => !states.get(cardId(id, kind))?.history.length)),
  )
  const seconds = cards.reduce((sum, s) => sum + answersExpected(s) * pace[kindOf(s)], LOOK_SECONDS * unmet.size)
  return Math.max(1, Math.round(seconds / 60))
}
