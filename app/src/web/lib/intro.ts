// The first minute (components/intro/FirstRun): shown once, to a new person on a device's first
// visit. And the "How this works" guide, which only opens when asked for (Today, Settings).
import { hasAnswers } from './adult'
import { hasRoom } from './db'
import { eventLog } from './events'
import { session } from './session'
import { createStore } from './store'

const KEY = 'kd-intro-seen'
const STEP_KEY = 'kd-first-step'

/** Which panel of the guide is open; null = closed. */
export const introStore = createStore<{ step: number | null }>({ step: null })

let seenInMemory = false

/** True once the first run was finished or skipped on this device (or a returning learner signed in). */
export function introSeen(): boolean {
  if (seenInMemory) return true
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function markIntroSeen(): void {
  seenInMemory = true
  try {
    localStorage.setItem(KEY, '1')
    localStorage.removeItem(STEP_KEY)
    // A full phone kept none of what he picked, and still takes this: ask again next time.
    void hasRoom().then((room) => room || localStorage.removeItem(KEY))
  } catch {
    // Storage disabled: it won't come back during this visit at least.
  }
}

/** Open the guide at a panel (or move to another one while it's open). */
export function openIntro(step = 0): void {
  introStore.set({ step })
}

/** Close (Skip, Got it, ✕, Escape). Whoever reads this before anything else still gets the first run. */
export function closeIntro(): void {
  introStore.set({ step: null })
}

/** The first run, in its order: what needs no phrases comes first. `yes` is Khmer Daily's only, `topics` needs a deck that has some. */
export type FirstRunStep = 'yes' | 'level' | 'topics' | 'cards'

/**
 * Where the first run is; null = its first step. Here rather than in the component, because the
 * quick check is a screen of its own and comes back to what follows the level. Kept on the device:
 * interrupted and opened again, he goes on where he was (his answers are in the settings already).
 */
export const firstRunStore = createStore<{ step: FirstRunStep | null }>({ step: keptStep() })
firstRunStore.subscribe(() => {
  try {
    localStorage.setItem(STEP_KEY, firstRunStore.get().step ?? '')
  } catch {
    // Storage disabled: he starts over next time.
  }
})

function keptStep(): FirstRunStep | null {
  try {
    return (['yes', 'level', 'topics', 'cards'] as const).find((s) => s === localStorage.getItem(STEP_KEY)) ?? null
  } catch {
    return null
  }
}

/** Whether the first run is on screen: toasts wait until it's done (they'd sit on its Skip button). */
export const firstRunOpen = createStore(false)

/**
 * Only for someone new: nobody with an answer on this device ever sees it, nor with an account, whose answers may still
 * be on their way. Unless he's in the middle of it: a new account on a phone somebody else learned on starts there (auth.ts).
 */
export const firstRunDue = (): boolean =>
  !introSeen() && (session.get().status !== 'signed-in' || firstRunStore.get().step !== null) && !hasAnswers(eventLog.get().events)
