// The last phrases he opened, on this device only (the top of the phrasebook).
import { createStore, useStore } from './store'

const KEY = 'kd-recent'
export const RECENT_MAX = 10

function read(): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string').slice(0, RECENT_MAX) : []
  } catch {
    return [] // storage off, or not ours
  }
}

const store = createStore<string[]>(read())

export function addRecent(noteId: string): void {
  const ids = [noteId, ...store.get().filter((id) => id !== noteId)].slice(0, RECENT_MAX)
  store.set(ids)
  try {
    localStorage.setItem(KEY, JSON.stringify(ids))
  } catch {
    // Storage off: remembered until the app closes.
  }
}

export const useRecent = (): string[] => useStore(store)
export const recentIds = (): string[] => store.get()
