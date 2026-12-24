// What every practice game's round is dealt with: seeded chance, and a memory of what came up lately,
// so the next round brings other phrases first. On this device only; nothing here is an answer or an event.

export type Rng = () => number

/** A seeded random number generator (mulberry32): the same seed deals the same round. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A seed for a new round. */
export const newSeed = (): number => Math.floor(Math.random() * 2 ** 32)

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** How many a round of Comebacks, Pictures or Mix it up has. */
export const ROUND = 10

// ---------------------------------------------------------------- "not lately"

export type Game = 'comebacks' | 'pictures' | 'mix' | 'part' | 'packs' | 'prices'

/** Beside the games: the new phrases a warm-up has shown him, and the sets Today has offered (lib/play/packs.ts). */
type Kept = Game | 'shown' | 'today'

/** How many ids each game remembers. */
export const LATELY_MAX = 60
const key = (game: Kept) => `kd-play-${game}`

/** The ids this game used lately, the latest last. */
export function lately(game: Kept): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(key(game)) ?? '[]')
    return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string').slice(-LATELY_MAX) : []
  } catch {
    return [] // storage off, or not ours
  }
}

/** Remember that these came up. Each game calls it as an item is shown, so a round closed halfway only uses up what he saw. */
export function remember(game: Kept, ...ids: string[]): void {
  const kept = lately(game).filter((id) => !ids.includes(id))
  try {
    localStorage.setItem(key(game), JSON.stringify([...kept, ...ids].slice(-LATELY_MAX)))
  } catch {
    // Storage off: the next round may repeat some.
  }
}

/**
 * Everything in the order a round should use it: what hasn't come up lately first, shuffled, then the
 * rest, longest ago first. Take what the round needs from the front, and shuffle that again: when
 * there's hardly more than one round's worth, the order would otherwise repeat too.
 */
export function freshFirst<T extends { id: string }>(items: readonly T[], used: readonly string[], rng: Rng): T[] {
  const last = new Map(used.map((id, i) => [id, i]))
  return shuffle(items, rng).sort((a, b) => (last.get(a.id) ?? -1) - (last.get(b.id) ?? -1))
}
