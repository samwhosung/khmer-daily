// Every object, merged from things/*.mjs. Each is drawn in a 60 x 60 box centred on 0,0 (KIT.md, "Things").
import { readdirSync } from 'node:fs'
const dir = new URL('things/', import.meta.url)
export const THINGS = {}, THING_FILE = {}, THING_PROBLEMS = []
for (const f of readdirSync(dir).filter((f) => f.endsWith('.mjs')).sort()) {
  try {
    for (const [name, s] of Object.entries((await import(new URL(f, dir))).default)) {
      if (THINGS[name]) { THING_PROBLEMS.push(`thing "${name}" is in both ${THING_FILE[name]} and ${f}`); continue }
      THINGS[name] = s; THING_FILE[name] = f
    }
  } catch (e) { THING_PROBLEMS.push(`things/${f}: ${e.message}`) }
}
