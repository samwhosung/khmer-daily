import { type Db, tx, utcDay } from './db'

const DAY_MS = 86_400_000
const PROBLEM_DAYS = 60
const ACCOUNT_DAYS = 60
/** A link that /help made and that nobody has answered with. */
const UNUSED_LINK_DAYS = 7
/** How long a flag that's dealt with can still be brought back. */
export const CLEARED_FLAG_DAYS = 90
/** And at most this many of them: a cleared-away flood mustn't fill the disk. */
export const MAX_CLEARED_FLAGS = 2000

/** Throw out what's past its time. Runs at start and once a day (index.ts). */
export function housekeeping(db: Db, now = Date.now()): void {
  tx(db, () => {
    db.prepare('DELETE FROM problems WHERE day < ?').run(utcDay(now - PROBLEM_DAYS * DAY_MS))
    db.prepare('DELETE FROM account_days WHERE day < ?').run(utcDay(now - ACCOUNT_DAYS * DAY_MS))
    db.prepare(
      `DELETE FROM recorders WHERE open = 1 AND created_at < ? AND NOT EXISTS (SELECT 1 FROM checks WHERE recorder_id = recorders.id)
         AND NOT EXISTS (SELECT 1 FROM recordings WHERE recorder_id = recorders.id)`,
    ).run(now - UNUSED_LINK_DAYS * DAY_MS)
    db.prepare('DELETE FROM flags WHERE cleared_at < ?').run(now - CLEARED_FLAG_DAYS * DAY_MS)
    db.prepare(
      `DELETE FROM flags WHERE cleared_at IS NOT NULL AND id NOT IN
         (SELECT id FROM flags WHERE cleared_at IS NOT NULL ORDER BY cleared_at DESC, created_at DESC LIMIT ?)`,
    ).run(MAX_CLEARED_FLAGS)
  })
}
