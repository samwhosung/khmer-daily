// node art/own.mjs <file>…: the drawings in files outside cards/ as JSON {id: svg}, checked like the others.
// build_en.py calls it for English Daily's own drawings, english/art/*.mjs (written like cards/*.mjs, rules in KIT.md).
import { relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { lint, load } from './load.mjs'
const cards = fileURLToPath(new URL('cards/', import.meta.url))
const { art, from, problems } = await load(process.argv.slice(2).map((f) => relative(cards, f)))
for (const [id, s] of Object.entries(art)) problems.push(...lint(id, s, from[id].endsWith('traded.mjs')))
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
// Only what goes inside the <svg>, like build.mjs.
const inner = (s) => s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')
process.stdout.write(JSON.stringify(Object.fromEntries(Object.entries(art).map(([id, s]) => [id, inner(s)]))))
