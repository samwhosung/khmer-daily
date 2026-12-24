// "Not now" on a tip (Today): it stays away for two weeks, or for good. Kept per browser, not synced.
import { createStore, useStore } from './store'

const HIDE_MS = 14 * 86_400_000

/** The tip stored under `key`: a hook that says whether it's away, and the ✕. `ms`: for how long (Infinity: for good). */
export function waveAway(key: string, ms = HIDE_MS): { useAway: () => boolean; hide: () => void } {
  let away = false
  try {
    away = Number(localStorage.getItem(key)) > Date.now()
  } catch {
    // Storage blocked, or a unit test without a window.
  }
  const store = createStore(away)
  return {
    useAway: () => useStore(store),
    hide() {
      store.set(true)
      try {
        localStorage.setItem(key, String(Date.now() + ms))
      } catch {
        // Storage blocked: it's gone for this visit at least.
      }
    },
  }
}
