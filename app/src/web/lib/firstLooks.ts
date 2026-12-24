// The first looks at new phrases of the running study day (lib/studySession.ts), in memory only: nothing is logged. Which ones he has
// had before is kept on the phone, only for the head of the card: closed before its question, a phrase isn't "new" again tomorrow.
import type { Settings } from '@shared/api'
import { dayStart } from './day'

let looks: { day: number; notes: ReadonlyMap<string, number> } = { day: 0, notes: new Map() }

/** Phrases met with a first look on the study day of `now`, by note id, and when. Shared by the day's sessions. */
export const metOn = (now: number, settings: Pick<Settings, 'dayStartsAtHour'>): ReadonlyMap<string, number> =>
  looks.day === dayStart(now, settings) ? looks.notes : new Map()

/** `at` null: taken back. */
export function setMet(noteId: string, at: number | null, now: number, settings: Pick<Settings, 'dayStartsAtHour'>): void {
  const notes = new Map(metOn(now, settings))
  if (at === null) notes.delete(noteId)
  else notes.set(noteId, at)
  looks = { day: dayStart(now, settings), notes }
  try {
    const others = before().filter((id) => id !== noteId)
    localStorage.setItem(KEY, JSON.stringify((at === null ? others : [...others, noteId]).slice(-MAX)))
  } catch {
    // Storage off: it says "New phrase" once more.
  }
}

const KEY = 'kd-looked'
/** Only the ones without an answer matter, a few a day at most. */
const MAX = 60

function before(): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(ids) ? ids : []
  } catch {
    return [] // storage off, or not ours
  }
}

/** Whether he has had a first look at it before, on this phone. */
export const lookedBefore = (noteId: string): boolean => before().includes(noteId)

/** Tests only. */
export const resetMet = (): void => void (looks = { day: 0, notes: new Map() })
