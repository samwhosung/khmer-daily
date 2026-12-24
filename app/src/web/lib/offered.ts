// What "Say this to someone today" (the end of a session) put first on the last days, on this device only: the next
// day it's something else, while there is something else (components/study/endPicks.ts).
const KEY = 'kd-say-today'

/** `day`: when the study day began. `ids`: put first on that day, more than one if they learned more in between. `before`: on the last day before it. */
interface Offered {
  day: number
  ids: string[]
  before: string[]
}

const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : [])

function read(): Offered {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Offered> | null
    return { day: Number(o?.day) || 0, ids: strings(o?.ids), before: strings(o?.before) }
  } catch {
    return { day: 0, ids: [], before: [] } // storage off, or not ours
  }
}

/** Put first on the last day before this one. The same all day long. */
export function offeredBefore(day: number): readonly string[] {
  const o = read()
  return o.day === day ? o.before : o.ids
}

export function markOffered(day: number, id: string): void {
  const o = read()
  const now = o.day === day ? { ...o, ids: [...new Set([...o.ids, id])] } : { day, ids: [id], before: o.ids }
  try {
    localStorage.setItem(KEY, JSON.stringify(now))
  } catch {
    // Storage off: then a phrase may come twice.
  }
}
