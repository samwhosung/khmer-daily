import type { CheckState } from '@shared/checks'
import { dayStart } from './day'

/** Today's answers: from 4 in the morning, as everywhere in the app. */
export const answeredToday = <T extends { at: number }>(answers: readonly T[], now = Date.now()): T[] => answers.filter((a) => a.at >= dayStart(now, { dayStartsAtHour: 4 }))

/** How many they have checked, today and in all. "Not sure" doesn't count. */
export function countChecks(mine: CheckState['mine'], now = Date.now()): { today: number; all: number } {
  const done = Object.values(mine).filter((m) => m.verdict !== 'unsure')
  return { today: answeredToday(done, now).length, all: done.length }
}
