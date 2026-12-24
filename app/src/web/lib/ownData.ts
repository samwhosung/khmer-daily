// Removing what this phone keeps about him.
import { deleteMeta } from './db'
import { tellOtherTabs } from './session'
import { wipeLocalData } from './sync'

/** Not about him: the admin link's mark. */
const KEEP = ['kd-admin']

/**
 * This phone as if he had never been here, apart from the downloaded phrases and sounds (they cost data
 * and say nothing about him). The page has to start again after it (accountSheet.ts startOver).
 */
export async function forgetPhone(): Promise<void> {
  await wipeLocalData()
  await Promise.all([deleteMeta('deviceId'), deleteMeta('marks')]) // whoever comes next isn't counted as new: the phrases are here (marks.ts)
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith('kd-') && !KEEP.includes(key)) localStorage.removeItem(key)
  } catch {
    // Storage blocked: nothing was kept there.
  }
  tellOtherTabs()
}
