// "Do all 210" on a catch-up day (lib/day.ts catchUpGoal): today's goal is lifted, on this device
// and for this study day only, or until he taps "Do fewer today". Not a setting and not synced, so tomorrow starts as usual.
import { createStore } from './store'

const KEY = 'kd-do-all'

function read(): number | null {
  try {
    return Number(localStorage.getItem(KEY)) || null
  } catch {
    return null // no storage: it holds until the app closes
  }
}

/** The study day (its start) whose goal is lifted. */
export const liftedDay = createStore<number | null>(read())

export function liftGoal(day: number): void {
  liftedDay.set(day)
  try {
    localStorage.setItem(KEY, String(day))
  } catch {
    // As above.
  }
}

/** Back to today's goal. What he has answered meanwhile counts toward it. */
export function lowerGoal(): void {
  liftedDay.set(null)
  try {
    localStorage.removeItem(KEY)
  } catch {
    // As above.
  }
}
