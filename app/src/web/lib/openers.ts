// The Today greeting: a real opener for this time of day, from phrases he has met. People here
// rarely say "suo-sdei" to a friend; they ask if you've eaten, or where you're going. English Daily's
// (en- ids) are what a guest or a friend would say to him. A deck has only its own.
import type { Settings } from '@shared/api'
import { cardId, type CardKind, type Deck, type Note } from '@shared/content'
import { dayNumber, dayStart, nextDayStart } from './day'
import type { CardState } from './scheduler'

/** Note id, and the hours it fits: from, up to. An opener past midnight ends above 24. */
export const OPENERS: [id: string, from: number, to: number][] = [
  ['slept-well-q', 4, 10],
  ['how-are-you', 6, 11],
  ['free-today-q', 8, 11],
  ['eaten-yet', 11, 14],
  ['where-going', 14, 18],
  ['off-again-q', 14, 18],
  ['where-you-been', 16, 19],
  ['bro-come-out', 17, 20],
  ['work-tiring-q', 18, 21],
  ['whatcha-doing', 18, 21],
  ['asleep-yet', 21, 28],
  ['en-good-morning', 4, 11],
  ['en-hows-it-going', 8, 17],
  ['en-good-afternoon', 12, 17],
  // Not "Good night" later on: that one is for leaving, and learners mix the two up as it is.
  ['en-good-evening', 17, 25],
]
/** When nothing he has met fits the hour. */
const ANYTIME = ['how-are-you', 'whatcha-doing', 'en-how-are-you', 'en-hows-it-going']

const CARD_KINDS: readonly CardKind[] = ['listen', 'say', 'reply', 'scene', 'turn']

/**
 * The opener for now, or null when no phrase fits: a plain hello. It shows a phrase together with
 * its meaning, so it's never one he still has to remember today: not in today's session
 * (`waiting`, note ids), not due, and not answered today either, so it doesn't change under him
 * once he has done the card. Met means before today; a phrase his level skipped counts as known
 * once he has studied on an earlier day. When several fit they take turns by day.
 */
export function openerFor(deck: Deck, states: Map<string, CardState>, settings: Settings, now: number, waiting: ReadonlySet<string>): Note | null {
  const today = dayStart(now, settings)
  const tomorrow = nextDayStart(now, settings)
  const notes = new Map(deck.notes.map((n) => [n.id, n]))
  const cardsOf = (id: string, kinds: readonly CardKind[]) => kinds.map((k) => states.get(cardId(id, k))).filter((s): s is CardState => !!s)
  const before = [...states.values()].some((s) => s.introducedAt !== null && s.introducedAt < today)
  const met = (id: string) =>
    cardsOf(id, ['listen', 'say']).some((s) => !s.suspended && (s.introducedAt !== null ? s.introducedAt < today : s.skipped && before))
  const studiedToday = (id: string) =>
    waiting.has(id) ||
    cardsOf(id, CARD_KINDS).some((s) => (!s.suspended && s.due !== null && s.due < tomorrow) || (s.lastReview !== null && s.lastReview >= today))
  const usable = (id: string) => notes.has(id) && met(id) && !studiedToday(id)
  const h = new Date(now).getHours()
  const fits = OPENERS.filter(([, from, to]) => (h >= from && h < to) || h + 24 < to).map(([id]) => id).filter(usable)
  const ids = fits.length ? fits : ANYTIME.filter(usable)
  return ids.length ? notes.get(ids[dayNumber(today) % ids.length])! : null
}
