// How much a day a new person starts with (settings.minutesPerDay, decisions/0019).
import { DEFAULT_SETTINGS, NEW_PERSON } from '@shared/api'
import { hasAnswers } from './adult'
import { eventLog } from './events'
import { session } from './session'
import { fillSettings, settingsStore } from './settings'

/**
 * Write a new person's minutes down on the first open. Whoever has an answer, or ever set a number of his
 * own, keeps what he has: nothing is written for him. Runs beside settleAdult, in both apps; a signed-in
 * device without answers waits for its next sync (the account may have some).
 */
export function settleMinutes({ synced = false } = {}): void {
  const { minutesPerDay, newPerDay } = settingsStore.get().value
  if (minutesPerDay !== undefined || newPerDay !== DEFAULT_SETTINGS.newPerDay || hasAnswers(eventLog.get().events)) return
  if (synced || session.get().status !== 'signed-in') fillSettings(NEW_PERSON)
}
