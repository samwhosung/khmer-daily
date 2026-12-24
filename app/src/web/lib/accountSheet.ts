// Which account sheet is open (components/account/AccountSheets). In a store, because they open from
// Today, Settings and the first run, and one opens as the screen under it changes (signing in).
import { createStore } from './store'

export type AccountSheet =
  /** `fresh`: just made, so it's the first time he sees it. */
  | { show: 'code'; fresh?: boolean }
  | { show: 'sign-in' }
  | { show: 'sign-out' }
  | { show: 'delete' }

export const accountSheet = createStore<AccountSheet | null>(null)

/** Link state for /settings#sync from a "Back it up": the name is asked right there, without a second button of that name. */
export const NAME_NOW = { nameNow: true }

let restart = false

/**
 * This phone has just forgotten someone (ownData.ts forgetPhone) and goes on with somebody else. Much of
 * the app still holds on to what it knew, a session in progress for one, so it starts again when the sheet closes.
 */
export const restartOnClose = (): void => void (restart = true)

export function closeAccountSheet(): void {
  accountSheet.set(null)
  if (restart) startOver()
}

/** The app from the beginning, from what's on the phone now. */
export function startOver(): void {
  restart = false
  location.replace('/')
}
