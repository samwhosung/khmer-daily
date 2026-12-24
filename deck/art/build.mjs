// node deck/art/build.mjs [--partial]  → app/content/art.json (what the app shows) and art-woman.json (what a woman sees differently)
// Checks every drawing (load.mjs lint) and that each phrase of the built decks has one. --partial: missing ones are fine.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { load, loadWoman, lint } from './load.mjs'
const here = (p) => new URL(p, import.meta.url), partial = process.argv.includes('--partial')
const { art, problems } = await load()
const { woman, drawn, problems: hersProblems, his, hers } = await loadWoman(art)
problems.push(...hersProblems)
for (const [id, s] of Object.entries(art)) problems.push(...lint(id, s))
for (const [id, s] of Object.entries(woman)) problems.push(...lint(id, s, !drawn[id]))
const known = new Set([...his.keys(), ...hers.keys()]), unknown = [...new Set([...Object.keys(art), ...Object.keys(drawn)])].filter((id) => !known.has(id))
const missing = [...new Set([...[...his.keys()].filter((id) => !art[id]), ...[...hers.keys()].filter((id) => !art[id] && !woman[id])])]
if (problems.length) { console.log(problems.join('\n')); console.log(`${problems.length} problems`); process.exit(1) }
if (unknown.length) console.log(`not in the deck (skipped): ${unknown.join(' ')}`)
// The app shows such a phrase without one, so nobody has to draw to add a phrase.
mkdirSync(here('../out'), { recursive: true })
writeFileSync(here('../out/undrawn.txt'), missing.map((id) => id + '\n').join(''))
if (missing.length) console.log(`${missing.length} phrases without a drawing${partial ? ', which is fine for now' : ''}: ${missing.slice(0, 5).join(' ')}${missing.length > 5 ? ' … (all of them: deck/out/undrawn.txt)' : ''}`)
if (missing.length && !partial) process.exit(1)
const inner = (s) => s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')
const pack = (art, ids) => Object.fromEntries(Object.keys(art).filter((id) => ids.has(id)).sort().map((id) => [id, inner(art[id])]))
const svg = pack(art, known)
// clear.txt: ids whose drawing alone made blind viewers think of exactly this phrase (one per line, # comments).
// clear-woman.txt: the same for the drawings that are different for a woman.
const clearIn = (file, svg) => (existsSync(here(file)) ? readFileSync(here(file), 'utf8').split('\n').map((l) => l.replace(/#.*/, '').trim()).filter((id) => svg[id]) : [])
const clear = clearIn('clear.txt', svg)
function write(file, body, what) {
  const version = createHash('sha1').update(JSON.stringify(body)).digest('hex').slice(0, 12)
  writeFileSync(here('../../app/content/' + file), JSON.stringify({ version, ...body }))
  console.log(`wrote app/content/${file} (${version}): ${what}, ${Math.round(JSON.stringify(body).length / 1024)} KB`)
}
write('art.json', { svg, clear }, `${Object.keys(svg).length} drawings, ${clear.length} clear without words`)
const hersSvg = pack(woman, known), hersClear = clearIn('clear-woman.txt', hersSvg)
write('art-woman.json', { svg: hersSvg, clear: hersClear }, `${Object.keys(hersSvg).length} drawings that are different for a woman, ${hersClear.length} clear without words`)
