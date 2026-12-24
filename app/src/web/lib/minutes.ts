// Minutes a day (settings.minutesPerDay, decisions/0019): what he has learned comes back first, new cards
// fill the time that's left, and there is at least one new one every day. Pure functions over his answers,
// so every device agrees. Someone with a fixed number of new cards (minutes 0 or missing) isn't touched by
// any of it. Everything tunable is in this file.
import type { Settings } from '@shared/api'
import type { Activity } from './day'

type Amount = Pick<Settings, 'minutesPerDay' | 'newPerDay'>

/**
 * What he can choose. `most`: new cards on any one day (more at once doesn't stick, however much time there
 * is). `month`: phrases met after 30 days of every day (simulated, both courses). `saying`: the same for
 * someone who only has to say them (SAY_LEVEL): most phrases are one card then, not two.
 */
export const CHOICES = [
  { minutes: 5, most: 5, month: 40, saying: 50 },
  { minutes: 10, most: 7, month: 75, saying: 105 },
  { minutes: 20, most: 12, month: 150, saying: 225 },
  { minutes: 30, most: 16, month: 220, saying: 330 },
]

/** The largest choice not above these minutes. */
export const choiceOf = (minutes: number) => [...CHOICES].reverse().find((c) => c.minutes <= minutes) ?? CHOICES[0]

/** The most new cards a day can bring: his own number, or what goes with his minutes. */
export const mostNew = ({ minutesPerDay, newPerDay }: Amount): number => (minutesPerDay ? choiceOf(minutesPerDay).most : newPerDay)

const SPEED_DAYS = 14
/** A new card takes about as long as three reviews: the first look, its steps, more misses. */
const NEW_IS = 3
/** Seconds one review takes, its misses included, until he has ENOUGH behind him to go by his own speed. */
const REVIEW_SECONDS = 16
const ENOUGH = 50

/**
 * How many reviews fit his minutes, at his own speed on his last 14 study days before the one starting at
 * `today` (so it's one number all day). Null for someone with a fixed number of new cards.
 * `onlyReviews`: at the speed of his reviews alone, once there are ENOUGH. Averaged over days full of new cards, a
 * review looks quicker than it is, since the first look isn't logged: on a full day that would be far too many.
 */
export function roomFor(s: Pick<Settings, 'minutesPerDay'>, days: Activity, today: number, onlyReviews = false): number | null {
  if (!s.minutesPerDay) return null
  let reviews = 0
  let ms = 0
  for (const [, d] of [...days].filter(([day]) => day < today).sort(([a], [b]) => b - a).slice(0, SPEED_DAYS)) {
    reviews += onlyReviews ? d.cards - d.fresh : d.cards + (NEW_IS - 1) * d.fresh
    ms += onlyReviews ? d.ms - d.freshMs : d.ms
  }
  if (onlyReviews && (reviews < ENOUGH || !ms)) return roomFor(s, days, today)
  // Never absurd: a phone put down on every card, or taps faster than anyone can think.
  const seconds = reviews < ENOUGH || !ms ? REVIEW_SECONDS : Math.min(30, Math.max(8, ms / 1000 / reviews))
  return Math.round((60 * s.minutesPerDay) / seconds)
}

/** Today's new cards: what fits beside the reviews due today, answered ones included. Never none. */
export const newToday = (s: Amount, due: number, room: number | null): number =>
  room === null ? s.newPerDay : Math.min(mostNew(s), Math.max(1, Math.floor((room - due) / NEW_IS)))

/** More than one and a half times his minutes is waiting (`room`: for reviews only): today asks for as many as fit beside one new card. */
export const fullDayGoal = (due: number, room: number): number | null => (due > 1.5 * room ? room - NEW_IS : null)
