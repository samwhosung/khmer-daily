import { statfsSync } from 'node:fs'

const MB = 1024 * 1024
/**
 * The real limit on how much the small server takes in. A full disk would stop everything on it, the
 * backups included, so new accounts stop first and new answers well before the end. Answers
 * that are refused stay on the phone and go up once there is room.
 */
/** Below this /api/health and /admin say so, before either happens. */
export const LOW_DISK = 1024 * MB
export const MIN_FREE_FOR_ACCOUNTS = 500 * MB
export const MIN_FREE_FOR_ANSWERS = 200 * MB

export function diskSpace(dir: string): { free: number; total: number } | null {
  try {
    const s = statfsSync(dir)
    return { free: s.bavail * s.bsize, total: s.blocks * s.bsize }
  } catch {
    return null
  }
}

/** Free bytes on that disk, looked up at most once a minute. If the system can't say, nothing is refused. */
export function freeDiskIn(dir: string): () => number {
  let free = Infinity
  let checkedAt = -Infinity
  return () => {
    if (Date.now() - checkedAt > 60_000) {
      free = diskSpace(dir)?.free ?? Infinity
      checkedAt = Date.now()
    }
    return free
  }
}
