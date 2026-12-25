// The study day: where it starts, what was answered on each one, the streak, and whether today is
// a day for catching up. Pure functions over the event log, so every device agrees.
import type { Settings, StudyEvent } from '@shared/api'
import { isCourseCard, isPracticeKind, parseCardId, type Course } from '@shared/content'
import { clockThen, zones, type Stay } from './zones'

/**
 * From this moment on the day of the answers counts from 4 am in Cambodia (scheduler.ts), and what was answered before it
 * says which topics someone was in without having been asked (soFar.ts). It lies some days after the release, so that a
 * phone that gets the new version late has given no answer the old way after it. If the release moves past it, move it
 * here. Never change it once it's live.
 */
export const DAY_MOVE_FROM = Date.UTC(2027, 0, 2)

type DayHour = Pick<Settings, 'dayStartsAtHour'>

/** Start of the current study day (local time, settings.dayStartsAtHour). */
export function dayStart(now: number, settings: DayHour): number {
  const d = new Date(now)
  d.setHours(settings.dayStartsAtHour, 0, 0, 0)
  if (d.getTime() > now) d.setDate(d.getDate() - 1)
  return d.getTime()
}

/** The study day an instant belongs to, as YYYY-MM-DD in local time. */
export function studyDay(at: number, settings: DayHour): string {
  const d = new Date(dayStart(at, settings))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Start of the next study day. Calendar arithmetic, so DST days are 23 or 25 hours. */
export function nextDayStart(now: number, settings: DayHour): number {
  const d = new Date(dayStart(now, settings))
  d.setDate(d.getDate() + 1)
  return d.getTime()
}

/** The start of the study day `n` days before the one starting at `day`. */
export function daysBefore(day: number, n: number, settings: DayHour): number {
  let d = day
  for (let i = 0; i < n; i++) d = dayStart(d - 1, settings)
  return d
}

/** The last `n` study days ending today, oldest first. */
export function lastDays(n: number, settings: DayHour, now: number): number[] {
  const out = [dayStart(now, settings)]
  while (out.length < n) out.unshift(dayStart(out[0] - 1, settings))
  return out
}

/** A running number for a study day (by its start), so gaps can be counted without daylight saving getting in the way. */
export function dayNumber(day: number): number {
  const d = new Date(day)
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000)
}

// ---------------------------------------------------------------- activity

export interface DayActivity {
  /** Every answer that day. */
  reviews: number
  /** Different cards answered that day: the size of its session, however often one came back. */
  cards: number
  /** Different phrases among them. */
  phrases: number
  /** Those of them he had never answered before. */
  fresh: number
  ms: number
  /** Of that, on the fresh ones, their steps included. */
  freshMs: number
  /** Phrases answered for the first time on either side: each had a first look before that. */
  met: number
}

/** The first look at a new phrase isn't an answer, but he listens and says it: about this long, it isn't logged. */
export const LOOK_SECONDS = 12

/** How long he practiced that day, as every screen says it. */
export const practiceMs = (a: DayActivity | undefined): number => (a ? a.ms + a.met * LOOK_SECONDS * 1000 : 0)

/** Study days with an answer, by day start. */
export type Activity = Map<number, DayActivity>

/** Conversations introduce themselves, without a first look. */
const TALK_RE = /^(en-)?dlg-/

/** Per event log (its array is replaced, never changed): every caller shares one pass over it. */
const cache = new WeakMap<StudyEvent[], { hour: number; course: Course; stays: readonly Stay[]; days: Activity }>()

/**
 * This course's answers by study day; events must be sorted by time. Only its own count: with
 * one account in both apps, each app's days are its own. An answer belongs to the day it was for him then, also when he
 * has flown to another time zone since (zones.ts).
 */
export function activityOf(events: StudyEvent[], settings: DayHour, course: Course): Activity {
  const hit = cache.get(events)
  const stays = zones()
  if (hit && hit.hour === settings.dayStartsAtHour && hit.course === course && hit.stays === stays) return hit.days
  const local = clockThen(stays)
  const days: Activity = new Map()
  let start = 0
  let end = -Infinity
  let cur: DayActivity | null = null
  let seen = new Set<string>()
  let notes = new Set<string>()
  let met = new Set<string>()
  const ever = new Set<string>()
  const everMet = new Set<string>()
  for (const e of events) {
    if (e.kind !== 'review' || !isCourseCard(e.cardId, course)) continue
    const at = local(e.at)
    if (at >= end || at < start) {
      start = dayStart(at, settings)
      end = nextDayStart(at, settings)
      cur = days.get(start) ?? { reviews: 0, cards: 0, phrases: 0, fresh: 0, ms: 0, freshMs: 0, met: 0 }
      days.set(start, cur)
      seen = new Set()
      notes = new Set()
      met = new Set()
    }
    cur!.reviews++
    if (!seen.has(e.cardId)) cur!.cards++
    if (!ever.has(e.cardId)) {
      cur!.fresh++
      met.add(e.cardId)
    }
    seen.add(e.cardId)
    const { noteId, kind } = parseCardId(e.cardId)
    notes.add(noteId)
    if (!everMet.has(noteId) && !isPracticeKind(kind) && !TALK_RE.test(noteId)) cur!.met++
    everMet.add(noteId)
    cur!.phrases = notes.size
    ever.add(e.cardId)
    cur!.ms += e.durationMs ?? 0
    if (met.has(e.cardId)) cur!.freshMs += e.durationMs ?? 0
  }
  cache.set(events, { hour: settings.dayStartsAtHour, course, stays, days })
  return days
}

/** Which day this is since his first answer, that one being 0. */
export function daysIn(events: StudyEvent[], settings: DayHour, course: Course, now: number): number {
  const [first] = activityOf(events, settings, course).keys()
  return first === undefined ? 0 : Math.max(0, dayNumber(dayStart(now, settings)) - dayNumber(first))
}

// ---------------------------------------------------------------- streak

/** One missed day in any this many doesn't break a streak. */
const DAY_OFF_EVERY = 7

export interface Streak {
  /** Days studied in the run going on now (today counts once he has answered; until then it isn't missed). */
  current: number
  longest: number
  /** A day off was used in the last 7 days. */
  dayOff: boolean
}

/**
 * The one streak rule, for Today and Stats: a run goes on over one missed day in any 7. The
 * number counts days studied, never the day off. A second miss inside 7 days ends the run; what
 * came after the first miss carries on as a new one.
 */
export function streakOf(days: Activity, settings: DayHour, now: number): Streak {
  const studied = [...days.keys()].map(dayNumber).sort((a, b) => a - b)
  const today = dayNumber(dayStart(now, settings))
  let longest = 0
  /** The run so far, and the part of it since its last missed day. */
  let run = 0
  let sinceMiss = 0
  let missed = -Infinity
  const cross = (from: number, to: number) => {
    const gap = to - from - 1
    if (gap > 1) {
      run = sinceMiss = 0
      missed = -Infinity
    } else if (gap === 1) {
      if (from + 1 - missed < DAY_OFF_EVERY) run = sinceMiss
      sinceMiss = 0
      missed = from + 1
    }
  }
  studied.forEach((day, i) => {
    if (i > 0) cross(studied[i - 1], day)
    run++
    sinceMiss++
    longest = Math.max(longest, run)
  })
  if (studied.length) cross(studied[studied.length - 1], today)
  return { current: run, longest, dayOff: run > 0 && today - missed < DAY_OFF_EVERY }
}

// ---------------------------------------------------------------- catching up

const USUAL_DAYS = 14
/** A catch-up day has more than this many reviews due, and more than CATCH_UP_FACTOR times the cards of his usual day. */
const CATCH_UP_MIN = 60
const CATCH_UP_FACTOR = 1.5
/**
 * How many of them he's asked to do: a quarter more cards than usual, which takes about as long as
 * a usual day (no new phrases with their steps), and never less than CATCH_UP_MIN.
 */
const CATCH_UP_GOAL = 1.25

/**
 * Cards on his usual day: the median of his last 14 days with any, before the day starting at
 * `day`. 0 without any. Cards, not answers: a new phrase takes several answers and a due review
 * about one, so answers would make the usual day look far bigger than it is. New ones count too:
 * someone learning many a day has few reviews yet, and an ordinary day would look like a pile.
 */
export function usualDay(days: Activity, day: number): number {
  const n = [...days]
    .filter(([d]) => d < day)
    .sort(([a], [b]) => b - a)
    .slice(0, USUAL_DAYS)
    .map(([, a]) => a.cards)
    .sort((a, b) => a - b)
  return n.length ? (n[(n.length - 1) >> 1] + n[n.length >> 1]) / 2 : 0
}

/** How many reviews a day with `due` of them asks for when it's a catch-up day, else null. */
export function catchUpGoal(due: number, usual: number): number | null {
  if (!usual || due <= CATCH_UP_MIN || due <= CATCH_UP_FACTOR * usual) return null
  return Math.max(CATCH_UP_MIN, Math.round(CATCH_UP_GOAL * usual))
}
