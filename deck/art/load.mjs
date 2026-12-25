// Collects every drawing in cards/*.mjs as {id: svg}, and checks them. Used by build.mjs and sheet.mjs.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { BLACK, learner, svg } from './kit.mjs'
const here = new URL('.', import.meta.url)
// dir: 'cards/' is everybody's (as a man gets them), 'cards-woman/' the ones drawn again for a woman (couples
// whose line changes sides). woman: true draws the same cards with her partner, `him`, in place of `her`;
// swap: true with the couple's places traded.
export async function load(files, { dir = 'cards/', woman = false, swap = false } = {}) {
  const art = {}, from = {}, problems = [], at = new URL(dir, here)
  learner.woman = woman
  learner.swap = swap
  for (const f of files ?? (existsSync(at) ? readdirSync(at) : []).filter((f) => f.endsWith('.mjs') && !f.startsWith('_')).sort()) {
    let mod
    try { mod = (await import(new URL(f, at))).default } catch (e) { problems.push(`${f}: ${e.message}`); continue }
    for (const [id, draw] of Object.entries(mod)) {
      if (from[id]) problems.push(`${id}: drawn in both ${from[id]} and ${f}`)
      from[id] = f
      try { art[id] = svg(typeof draw === 'function' ? draw() : draw) } catch (e) { problems.push(`${id} (${f}): ${e.message}`) }
    }
  }
  learner.woman = learner.swap = false
  return { art, from, problems }
}
// What a woman sees instead of his drawing. drawn: drawn again (cards-woman/); else the same card with the couple's
// places traded where the line changes sides, or with her partner in it where the couple is what it's about.
const read = (f) => new Map(JSON.parse(readFileSync(new URL('../../app/content/' + f, here))).notes.map((n) => [n.id, n]))
const text = (n) => [n?.en, n?.ctx, n?.scene, n?.lead?.hear, ...(n?.lines ?? []).map((l) => l.who)].join(' ')
export async function loadWoman(art) {
  const his = read('deck.json'), hers = read('deck-woman.json')
  const { art: drawn, problems } = await load(undefined, { dir: 'cards-woman/', woman: true })
  const turned = (await load(undefined, { swap: true })).art, him = (await load(undefined, { woman: true })).art
  const couple = (id) => hers.get(id).topic === 'partner' || (/\b(she|her|girlfriend)\b/i.test(text(his.get(id))) && /\b(he|him|his|boyfriend)\b/i.test(text(hers.get(id))))
  const woman = Object.fromEntries([...hers.keys()].flatMap((id) => {
    const s = drawn[id] ?? (!art[id] ? undefined : his.has(id) && his.get(id).dir !== hers.get(id).dir ? turned[id] : couple(id) ? him[id] : undefined)
    return s && s !== art[id] ? [[id, s]] : []
  }))
  return { woman, drawn, problems, his, hers }
}
const OK = new Set(['svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon', 'text'])
const VARS = new Set(['none', 'var(--ink)', 'var(--you)', 'var(--paper)', 'var(--soft)', 'var(--tint)'])
export const MAX = 2600
// `turned`: a woman's version made from his by itself (short hair is a little longer to draw).
export function lint(id, s, turned = false) {
  const out = [], max = turned ? MAX + 250 : MAX
  if (s.length > max) out.push(`${s.length} characters (max ${max})`)
  if (/NaN|undefined|\bnull\b/.test(s)) out.push('NaN or undefined inside')
  for (const [, t] of s.matchAll(/<([a-zA-Z]+)/g)) if (!OK.has(t)) out.push(`<${t}> is not allowed`)
  if (/\sid=|href|style=|url\(|<!--|\ssw=|FILL|CONTRAST/.test(s)) out.push('ids, links, styles, comments or an unfilled FILL')
  for (const [, a, v] of s.matchAll(/\b(fill|stroke)="([^"]*)"/g)) if (!VARS.has(v) && !(a === 'fill' && v === BLACK)) out.push(`${a}="${v}"`)
  // BLACK stays dark in dark mode, so only an ink outline shows where it ends there.
  for (const [tag] of s.matchAll(/<[^>]*>/g)) if (tag.includes(`fill="${BLACK}"`) && /stroke="(?!var\(--ink\))/.test(tag)) out.push('BLACK without an ink outline')
  for (const [, t] of s.matchAll(/<text[^>]*>([^<]*)</g)) if (/[A-Za-z\u1780-\u17ff]/.test(t)) out.push(`words in the picture: "${t}"`)
  return out.map((m) => `${id}: ${m}`)
}
// An object from things/: one coloured surface, no line widths of its own.
export function lintThing(name, t) {
  const out = []
  if (t.length > 900) out.push(`${t.length} characters (max 900)`)
  if (!t.includes('"FILL"')) out.push('no surface with fill="FILL"')
  if (/stroke-width|opacity|style=|\sid=|href/.test(t)) out.push('use sw="4.5" for fine lines, and no opacity, style, id or href')
  for (const [, tag] of t.matchAll(/<([a-zA-Z]+)/g)) if (!OK.has(tag) || tag === 'svg' || tag === 'text') out.push(`<${tag}> is not allowed`)
  for (const [, a, v] of t.matchAll(/\b(fill|stroke)="([^"]*)"/g)) if (!['none', 'FILL', 'CONTRAST', 'var(--ink)', 'var(--paper)', 'var(--tint)'].includes(v)) out.push(`${a}="${v}"`)
  return out.map((m) => `${name}: ${m}`)
}
