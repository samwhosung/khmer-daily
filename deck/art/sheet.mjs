// Look at drawings.  node sheet.mjs <out.png> [cards/01.mjs … | id id …] [--dark] [--thumbs] [--blind] [--cols 6] [--px 200]
// --things things/x.mjs: every object in that file, big and orange, small beside him, and at 44 px
// --woman: as a woman gets them (cards-woman/, else places traded where the line changes sides, else her partner in place of his)
// --en: English Daily's own drawings (../english/art/) beside Khmer Daily's
// --thumbs: 44 px, light and dark, as in the phrase list · --blind: numbers instead of names (key printed as JSON)
import { existsSync, readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { load, loadWoman, lint, lintThing } from './load.mjs'
import { bean, svg, thing, SIZE, Y } from './kit.mjs'
import { THINGS, THING_FILE, THING_PROBLEMS } from './things.mjs'
const args = process.argv.slice(2), flag = (n) => { const i = args.indexOf('--' + n); return i < 0 ? false : (args.splice(i, 1), true) }
const opt = (n, v) => { const i = args.indexOf('--' + n); return i < 0 ? v : Number(args.splice(i, 2)[1]) }
const english = flag('en'), woman = flag('woman'), dark = flag('dark'), thumbs = flag('thumbs'), blind = flag('blind'), cols = opt('cols', 6), px = opt('px', 200)
const out = args.shift(), files = args.filter((a) => a.endsWith('.mjs')).map((f) => f.split('/').pop()), ids = args.filter((a) => !a.endsWith('.mjs') && a !== '--things')
const things = args.length && process.argv.includes('--things') ? Object.keys(THINGS).filter((n) => files.includes(THING_FILE[n]) || ids.includes(n)) : null
if (things) ids.splice(0, ids.length, ...things)
const { art, problems } = things ? { problems: things.flatMap((n) => lintThing(n, THINGS[n])), art: Object.fromEntries(things.map((n) => [n, svg(thing(n, 60, 60, 1.7, 0, Y))])) } : await load(files.length ? files : undefined, { dir: woman && args.some((a) => a.includes('cards-woman/')) ? 'cards-woman/' : english && files.length ? '../english/art/' : 'cards/' })
if (english && !files.length && !things) { const e = await load(undefined, { dir: '../english/art/' }); Object.assign(art, e.art); problems.push(...e.problems) }
if (woman && !things) { const w = await loadWoman(files.length ? (await load()).art : art); for (const [id, s] of Object.entries(w.woman)) if (art[id] || ids.includes(id)) art[id] = s; problems.push(...w.problems) }
const show = ids.length ? ids : Object.keys(art)
for (const p of [...THING_PROBLEMS, ...problems, ...show.flatMap((id) => (art[id] ? lint(id, art[id]) : [`${id}: not drawn`]))]) console.log('LINT', p)
const captions = (f) => { const u = new URL(`../../app/content/${f}`, import.meta.url); return existsSync(u) ? JSON.parse(readFileSync(u)).notes.map((n) => [n.id, n.en ?? n.r]) : [] }
const en = Object.fromEntries([...captions(`deck${woman ? '-woman' : ''}.json`), ...(english ? captions('deck-en.json') : [])])
const LIGHT = '--ink:#1c1a17;--you:#c2410c;--soft:#fde9dc;--paper:#fbf8f3;--tint:#e9e1d5', DARK = '--ink:#eeeae3;--you:#ff8a3d;--soft:#4a2c1b;--paper:#121316;--tint:#353a44'
const small = (id) => things && !blind ? `<div style="display:flex;align-items:end;gap:8px"><div style="width:96px">${svg(bean('you', 34, 113, SIZE.M) + thing(id, 88, 62, .62))}</div><div style="width:44px">${art[id]}</div></div>` : ''
const cell = (id, i) => `<div>${art[id] ?? ''}${small(id)}<p>${blind ? `<b>${i + 1}</b>` : (en[id] ?? id).replace(/</g, '&lt;') + `<br><small>${id}</small>`}</p></div>`
const css = `*{box-sizing:border-box}body{margin:0;font:14px/1.25 system-ui;width:max-content}p{margin:3px 0 0;text-align:center;max-width:${px}px}small{opacity:.55}.g{display:grid;gap:14px;padding:16px;grid-template-columns:repeat(${cols},${px}px);background:var(--paper);color:var(--ink)}.t{display:flex;flex-wrap:wrap;gap:12px;padding:14px;width:760px;background:var(--paper)}.t svg{width:44px;height:44px}`
const html = thumbs ? [LIGHT, DARK].map((v) => `<div class="t" style="${v}">${show.map((id) => art[id] ?? '').join('')}</div>`).join('') : `<div class="g" style="${dark ? DARK : LIGHT}">${show.map(cell).join('')}</div>`
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 400, height: 300 }, deviceScaleFactor: thumbs ? 2.5 : 1 })
// Where the ink really ends: painted on a canvas with room around the grid.
const edges = await p.evaluate(async (list) => {
  const c = new OffscreenCanvas(320, 320), g = c.getContext('2d', { willReadFrequently: true }), out = {}
  for (const [id, s] of list) {
    const img = new Image(); img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(s.replace('viewBox="0 0 120 120"', 'xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="-20 -20 160 160"').replace(/var\(--\w+\)/g, '#000'))
    try { await img.decode() } catch { out[id] = 'broken'; continue }
    g.clearRect(0, 0, 320, 320); g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, 320, 320).data; let a = 999, t = 999, z = -999, e = -999
    for (let y = 0; y < 320; y++) for (let x = 0; x < 320; x++) if (d[(y * 320 + x) * 4 + 3] > 60) { a = Math.min(a, x); z = Math.max(z, x); t = Math.min(t, y); e = Math.max(e, y) }
    out[id] = [a, t, z + 1, e + 1].map((n) => Math.round(n / 2 - 20))
  }
  return out
}, show.filter((id) => art[id]).map((id) => [id, art[id]]))
for (const [id, e] of Object.entries(edges)) {
  if (e === 'broken') { console.log(`LINT ${id}: the picture doesn't load (broken markup)`); continue }
  const [a, t, z, d] = e, lo = things ? 1 : 2, hi = 120 - lo
  if (a < lo || t < lo || z > hi || d > hi) console.log(`LINT ${id}: ink runs from ${a},${t} to ${z},${d}; keep it inside ${lo + 2}..${hi - 2}`)
  else if (Math.max(z - a, d - t) < 84) console.log(`LINT ${id}: small, only ${z - a} x ${d - t} of 120`)
}
await p.setContent(`<style>${css}</style>${html}`); await (await p.$('body')).screenshot({ path: out }); await b.close()
if (blind) console.log(JSON.stringify(Object.fromEntries(show.map((id, i) => [i + 1, id]))))
console.log(`${show.length} drawings, average ${Math.round(show.reduce((n, id) => n + (art[id]?.length ?? 0), 0) / show.length)} characters → ${out}`)
