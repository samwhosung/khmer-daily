// Where he was when: after a long flight the days he has practiced stay the days they were. An answer only knows its
// moment, and read with the clock of another country an evening and the next noon can fall on one day, which leaves a
// hole beside it. So this phone remembers which time zone it was in from when on. Only here: another phone counts with its own.
const KEY = 'kd-zones'

/** From `from` on (0: always, as far as this phone knows) it was in `zone`. */
export interface Stay {
  from: number
  zone: string
}

const here = () => Intl.DateTimeFormat().resolvedOptions().timeZone

function read(): Stay[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Stay[]
    return Array.isArray(list) ? list.filter((s) => typeof s?.from === 'number' && typeof s.zone === 'string') : []
  } catch {
    return []
  }
}

let stays: Stay[] | undefined

/** The time zones of this phone, oldest first; the one it's in now is written down if it's new. */
export function zones(now = Date.now()): readonly Stay[] {
  stays ??= read()
  const zone = here()
  if (stays.at(-1)?.zone === zone) return stays
  // As many as a year of flights: more would only slow it down.
  stays = [...stays, { from: stays.length ? now : 0, zone }].slice(-50)
  try {
    localStorage.setItem(KEY, JSON.stringify(stays))
  } catch {
    // Storage disabled: he keeps it until the app closes.
  }
  return stays
}

/** For tests: read again what is stored. */
export const forgetZones = () => void (stays = undefined)

const clocks = new Map<string, Intl.DateTimeFormat | null>()
const HOUR = 3_600_000

/** How far that zone's clock was from UTC at a moment, in ms; null for a name this browser doesn't know. */
function offsetIn(zone: string, at: number): number | null {
  if (!clocks.has(zone)) {
    try {
      clocks.set(zone, new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }))
    } catch {
      clocks.set(zone, null)
    }
  }
  const clock = clocks.get(zone)
  if (!clock) return null
  const p = Object.fromEntries(clock.formatToParts(at).map((x) => [x.type, Number(x.value)]))
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(at / 60_000) * 60_000
}

/**
 * Turns the moment of an answer into the one that has, on the clock here, the date and time it had for him then. The same
 * moment for everything since he came to this time zone, which for nearly everybody is everything.
 */
export function clockThen(list: readonly Stay[] = zones()): (at: number) => number {
  const now = list.at(-1)
  if (!now || list.length < 2) return (at) => at
  // Asked for every answer of the log: once per hour with answers is enough.
  const known = new Map<number, number>()
  return (at) => {
    if (at >= now.from) return at
    const hour = Math.floor(at / HOUR)
    let shift = known.get(hour)
    if (shift === undefined) {
      const stay = list.findLast((s) => s.from <= at) ?? list[0]
      const then = stay.zone === now.zone ? null : offsetIn(stay.zone, at)
      shift = then === null ? 0 : then + new Date(at).getTimezoneOffset() * 60_000
      known.set(hour, shift)
    }
    return at + shift
  }
}
