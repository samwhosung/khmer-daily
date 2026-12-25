// The Beans drawing kit. Rules, sizes and the meaning of every sign: KIT.md. Objects: things.mjs.
// Every helper returns an SVG string on a 120 x 120 grid, y grows down. A bean stands ON (x, y).
import { THINGS } from './things.mjs'
export const I = 'var(--ink)', Y = 'var(--you)', P = 'var(--paper)', S = 'var(--soft)', T = 'var(--tint)'
// For what is black or lies in the dark: this one stays dark in dark mode too. Only as a fill, with an ink outline (KIT.md, section 1).
export const BLACK = '#26221d'
export const r = (n) => String(Math.round(n * 2) / 2).replace(/^(-?)0\./, '$1.')
const clamp = (n, a, b) => Math.min(b, Math.max(a, n))
const rad = (a) => (a * Math.PI) / 180

// ---------------------------------------------------------------- lines and shapes
export const path = (p, o = {}) => `<path d="${p}"${o.f ? ` fill="${o.f}"` : ''}${o.s ? ` stroke="${o.s}"` : ''}${o.w ? ` stroke-width="${r(o.w)}"` : ''}${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`
// Lines on something BLACK: paper with an ink edge, so they show in light and dark mode.
export const onBlack = (p, w = 5) => path(p, { w: w + 5 }) + path(p, { s: P, w })
export const dot = (x, y, q, f = I) => `<circle cx="${r(x)}" cy="${r(y)}" r="${r(q)}" fill="${f}" stroke="none"/>`
export const group = (x, y, s, rot, inner) => `<g transform="translate(${r(x)} ${r(y)})${rot ? ` rotate(${rot})` : ''}${s === 1 ? '' : ` scale(${s})`}">${inner}</g>`
export const txt = (s, x, y, z, c = I) => `<text x="${r(x)}" y="${r(y)}" font-family="ui-rounded, system-ui, sans-serif" font-weight="800" font-size="${z}" text-anchor="middle" fill="${c}" stroke="none">${s}</text>`

// thing(name, x, y, scale, rotation, fill): an object from things.mjs, centred on (x, y), 60 units big at scale 1.
// The outline stays 5 thick at any scale. fill: S when a bean is in the picture, Y when the thing is the whole card.
export const thing = (name, x, y, s = 1, rot = 0, fill = S) => {
  const t = THINGS[name]; if (!t) throw new Error(`no thing called "${name}"`)
  return `<g transform="translate(${r(x)} ${r(y)})${rot ? ` rotate(${rot})` : ''}${s === 1 ? '' : ` scale(${s})`}" stroke-width="${r((s > 1.35 ? 6 : 5) / s)}">${t.replaceAll('FILL', fill).replaceAll('CONTRAST', fill === Y ? P : I).replace(/ sw="([\d.]+)"/g, (_, n) => ` stroke-width="${r(n / s)}"`)}</g>`
}

// ---------------------------------------------------------------- the cast
export const at = (b, u, v) => [b.x + b.dir * u * b.w, b.y - v * b.h] // u -.5 back .. .5 front, v 0 foot .. 1 crown
const d = (b, cmds) => cmds.map(([c, ...n]) => c + Array.from({ length: n.length / 2 }, (_, i) => at(b, n[2 * i], n[2 * i + 1]).map(r).join(' ')).join(' ')).join('')
const BODY = [['M', .04, 1], ['C', .34, 1, .47, .84, .45, .66], ['C', .44, .55, .41, .48, .45, .36], ['C', .52, .14, .36, 0, .04, 0], ['C', -.3, 0, -.5, .14, -.5, .42], ['C', -.5, .76, -.3, 1, .04, 1]]
const bun = (b, u = -.12, v = 1.1) => { const [x, y] = at(b, u, v); return dot(x, y, 8 * b.k) }
const glasses = (b) => { const [u] = at(b, -.15, 0), [v] = at(b, .25, 0), [, e] = at(b, 0, b.ey ?? .7); return `<circle cx="${r(u)}" cy="${r(e)}" r="${r(8.5 * b.k)}"/><circle cx="${r(v)}" cy="${r(e)}" r="${r(8.5 * b.k)}"/>` }
const tache = (b) => { const [x, y] = at(b, b.gx ?? .04, (b.ey ?? .7) - .13), k = b.k; return path(`M${r(x - 9 * k)} ${r(y + 1)}q${4.5 * k}-6 ${9 * k}-1q${4.5 * k}-5 ${9 * k} 1`, { w: 5.5 * k }) }
const cap = (b) => path(d(b, [['M', .46, .84], ['L', -.44, .84], ['C', -.62, 1.2, .6, 1.24, .46, .84], ['Z']]), { f: I }) + path(d(b, [['M', .4, .84], ['L', .74, .8]]), { w: 6 * b.k })
const short = (b, w = 7) => path(d(b, [['M', .36, .93], ['C', .1, 1.06, -.36, 1.02, -.46, .72]]), { w: w * b.k })
export const HAIR = {
  her: (b) => path(d(b, [['M', .3, .96], ['C', .02, 1.12, -.5, 1, -.54, .62], ['C', -.56, .42, -.5, .32, -.6, .2]]), { w: 10 * Math.max(b.k, .8) }),
  him: (b) => path(d(b, [['M', -.46, .7], ['C', -.52, 1.12, .14, 1.2, .47, 1.09], ['C', .4, .96, .26, .9, .08, .9], ['C', -.1, .9, -.36, .9, -.46, .7], ['Z']]), { f: I, w: 3 }),
  mom: (b) => bun(b) + path(d(b, [['M', .3, .94], ['C', .05, 1.06, -.38, 1, -.48, .66]]), { w: 8 * b.k }),
  gran: (b) => bun(b) + glasses(b),
  dad: (b) => short(b) + tache(b),
  gramps: (b) => path(d(b, [['M', -.46, .86], ['Q', -.62, .72, -.5, .58]]), { w: 8 * b.k }) + glasses(b) + tache(b),
  sis: (b) => path(d(b, [['M', .3, .95], ['C', .1, 1.04, -.2, 1.02, -.32, .88], ['C', -.6, 1.02, -.82, .84, -.72, .52]]), { w: 9 * b.k }),
  bro: (b) => short(b, 9),
  friend: (b) => path(d(b, [['M', -.12, .98], ['L', -.22, 1.13], ['M', .06, 1], ['L', .08, 1.17], ['M', .24, .97], ['L', .36, 1.1]]), { w: 6 * b.k }),
  pal: (b) => path(d(b, [['M', -.36, .9], ['Q', -.3, 1.16, -.06, 1.06], ['Q', .1, 1.22, .24, 1.05], ['Q', .42, 1.08, .4, .88]]), { w: 7 * b.k }),
  kid: (b) => path(d(b, [['M', .04, .99], ['C', 0, 1.2, .3, 1.26, .26, 1.1]]), { w: 5.5 }),
  girl: (b) => path(d(b, [['M', -.36, .86], ['Q', -.74, 1.06, -.68, .68], ['M', .38, .86], ['Q', .78, 1.06, .7, .68]]), { w: 7 * b.k }),
  baby: (b) => { const [x, y] = at(b, b.gx ?? .04, (b.ey ?? .7) - (b.md ?? .19)); return path(d(b, [['M', .04, .99], ['C', 0, 1.2, .3, 1.26, .26, 1.1]]), { w: 5 }) + `<circle cx="${r(x)}" cy="${r(y)}" r="4.5" fill="${S}" stroke-width="4"/>` },
  vendor: (b) => path(d(b, [['M', -.45, .8], ['L', -.66, .94], ['M', -.45, .8], ['L', -.66, .66]]), { w: 6 * b.k }) + path(d(b, [['M', .49, .8], ['C', .5, 1.32, -.5, 1.34, -.52, .76], ['C', -.2, .9, .2, .92, .49, .8], ['Z']]), { f: T }) + path(d(b, [['M', -.17, 1.12], ['L', -.15, .87], ['M', .15, 1.12], ['L', .15, .88], ['M', -.42, 1], ['Q', 0, 1.06, .42, 1]]), { w: 4.5 }),
  mass: (b) => path(d(b, [['M', .45, .6], ['C', .5, 1.13, -.46, 1.13, -.5, .56]]), { w: 10 * b.k }),
  host: (b) => { const [x, y] = at(b, .34, .93), q = 5 * b.k; return path(d(b, [['M', .3, .97], ['C', 0, 1.1, -.48, 1, -.54, .62], ['Q', -.56, .5, -.44, .46]]), { w: 9 * b.k }) + [0, 72, 144, 216, 288].map((a) => dot(x + q * Math.sin(rad(a)), y - q * Math.cos(rad(a)), 4 * b.k, S)).join('') + `<circle cx="${r(x)}" cy="${r(y)}" r="${r(8.5 * b.k)}" stroke-width="4"/>` + dot(x, y, 2.6 * b.k) },
  waiter: (b) => path(d(b, [['M', -.12, .33], ['L', .24, .2], ['L', .24, .33], ['L', -.12, .2], ['Z']]), { f: I, w: 4 }) + path(d(b, [['M', .34, .95], ['C', .1, 1.08, -.2, 1.04, -.36, .88]]), { w: 9 * b.k }),
  boss: (b) => path(d(b, [['M', .02, .38], ['L', .14, .38], ['L', .19, .12], ['L', .08, .03], ['L', -.03, .12], ['Z']]), { f: I, w: 3 }) + short(b, 9),
  police: (b) => { const [x, y] = at(b, 0, 1); return cap(b) + spark(x, y, 6.5 * b.k, P) },
  driver: cap,
  doc: (b) => { const [x, y] = at(b, .06, .24), q = 6 * b.k; return short(b) + path(`M${r(x - q)} ${r(y)}H${r(x + q)}M${r(x)} ${r(y - q)}V${r(y + q)}`, { w: 5.5 }) },
  monk: (b) => path(d(b, [['M', -.41, .8], ['C', -.32, .56, .1, .42, .46, .34], ['C', .52, .12, .34, 0, .04, 0], ['C', -.3, 0, -.5, .14, -.5, .42], ['Q', -.5, .64, -.41, .8], ['Z']]), { f: Y })
    + (b.w < 36 ? '' : path(d(b, [['M', -.34, .46], ['Q', -.02, .3, .32, .2], ['M', -.32, .27], ['Q', -.12, .16, .1, .12]]), { s: P, w: 4.5 })),
  any: () => '', you: () => '',
}
// eyes dot wide shut happy squeeze odd wink hearts away · mouth smile flat small sad wave smirk open yell grin tongue kiss none
// brow mad sorry · blush · tear
export const face = (b) => {
  const you = b.who === 'you', c = you ? P : I, q = b.w > 50 ? 4.5 : b.w < 31 ? 3.2 : 3.8, sp = b.w > 50 ? .17 : .18, cx = b.gx ?? (you ? .06 : .04), ey = b.ey ?? .7
  const [lx, ly] = at(b, cx - sp, ey), [rx] = at(b, cx + sp, ey), [mx, my] = at(b, cx, ey - (b.md ?? .19)), a = Math.min(lx, rx), z = Math.max(lx, rx), k = b.w > 50 ? 1.25 : b.w < 31 ? .8 : 1
  const e = b.eyes ?? 'dot', m = b.mouth ?? (b.who === 'baby' ? 'none' : 'smile'), g = (p) => path(p, { s: c, w: 4.5 }), arc = (x, up) => g(`M${r(x - 4 * k)} ${r(ly + (up ? 2 : -1))}q${4 * k} ${(up ? -6 : 5) * k} ${8 * k} 0`)
  let o = ''
  if (e === 'dot') o += dot(a, ly, q, c) + dot(z, ly, q, c)
  if (e === 'away') o += dot(a - b.dir * 4, ly - 1, q, c) + dot(z - b.dir * 4, ly - 1, q, c)
  if (e === 'wide') o += [a, z].map((x) => (you ? dot(x, ly, 6 * k, P) + dot(x + b.dir * (b.look ?? 1.5), ly + (b.lookY ?? 0), 3 * k, I) : dot(x, ly, 6 * k, I) + dot(x + b.dir * (b.look ?? 1.5), ly + (b.lookY ?? -1.5), 2.2 * k, P))).join('')
  if (e === 'happy') o += arc(a, 1) + arc(z, 1)
  if (e === 'shut') o += arc(a) + arc(z)
  if (e === 'wink') o += (b.dir > 0 ? dot(a, ly, q, c) + arc(z, 1) : arc(a, 1) + dot(z, ly, q, c))
  if (e === 'squeeze') o += g(`M${r(a - 4 * k)} ${r(ly - 4 * k)}l${6 * k} ${4 * k}-${6 * k} ${4 * k}M${r(z + 4 * k)} ${r(ly - 4 * k)}l-${6 * k} ${4 * k} ${6 * k} ${4 * k}`)
  if (e === 'odd') o += dot(b.dir > 0 ? a : z, ly, q + 1.6, c) + dot(b.dir > 0 ? z : a, ly, q - 1, c)
  if (e === 'hearts') o += heart(a - 1, ly, 7.5 * k, c) + heart(z + 1, ly, 7.5 * k, c)
  if (b.brow === 'mad') o += g(`M${r(a - 5 * k)} ${r(ly - 11 * k)}l${8 * k} ${4 * k}M${r(z + 5 * k)} ${r(ly - 11 * k)}l-${8 * k} ${4 * k}`)
  if (b.brow === 'sorry') o += g(`M${r(a - 5 * k)} ${r(ly - 7 * k)}l${7 * k}-${4 * k}M${r(z + 5 * k)} ${r(ly - 7 * k)}l-${7 * k}-${4 * k}`)
  if (b.blush) o += path(`M${r(a - 7 * k)} ${r(ly + 8 * k)}h${3 * k}M${r(z + 4 * k)} ${r(ly + 8 * k)}h${3 * k}`, { s: you ? P : Y, w: 3.5 })
  if (b.tear) o += drop(b.dir > 0 ? z + 3 : a - 3, ly + 11 * k, !you, you ? P : I)
  const M = (w, p) => g(`M${r(mx - w * k)} ${r(my)}${p}`)
  if (m === 'smile') o += M(5, `q${5 * k} ${5 * k} ${10 * k} 0`)
  if (m === 'flat') o += M(5, `h${10 * k}`)
  if (m === 'small') o += M(2.5, `h${5 * k}`)
  if (m === 'sad') o += M(5, `q${5 * k} ${-5 * k} ${10 * k} 0`)
  if (m === 'wave') o += M(7, `q${3.5 * k}-5 ${7 * k} 0t${7 * k} 0`)
  if (m === 'smirk') o += M(5, `q${6 * k} 4 ${10 * k}-3`)
  if (m === 'kiss') o += dot(mx, my, 3.4 * k, c) + heart(mx + b.dir * 25, my - 5, 7.5, you ? Y : S)
  if (m === 'open') o += `<ellipse cx="${r(mx)}" cy="${r(my + 2)}" rx="${r(4.5 * k)}" ry="${r(5.5 * k)}" fill="${c}" stroke="none"/>`
  if (m === 'yell') o += `<ellipse cx="${r(mx)}" cy="${r(my + 3)}" rx="${r(7.5 * k)}" ry="${r(8.5 * k)}" fill="${c}" stroke="none"/>`
  if (m === 'grin' || m === 'tongue') o += `<path d="M${r(mx - 7 * k)} ${r(my - 1)}h${14 * k}q${-1 * k} ${10 * k} ${-7 * k} ${10 * k}t${-7 * k} ${-10 * k}Z" fill="${c}" stroke="none"/>` + (m === 'tongue' ? dot(mx + 1, my + 8 * k, 4 * k, you ? I : Y) : '')
  return o
}
// bean(who, x, y, {w, h, dir, lean, eyes, mouth, brow, blush, tear, ey, gx, md, halo, look, lookY, behind, front, hat})
// hat: someone else's headgear or outfit on top of his own look: hat: 'vendor' (krama round the head), 'driver', 'police', 'doc', 'boss', 'waiter'.
// bean(b) also takes one object {who, x, y, …}; the poses in poses.mjs use the same object.
// A woman's drawings (build.mjs, sheet.mjs --woman): her partner is `him` wherever a card says `her`. Where the
// couple's line changes sides (he says what she'd hear), swap: they trade places, bubbles and arms with them.
// Say English's learner is the driver, the waiter, the vendor: traded(card, 'driver') draws a Say Khmer card with
// the learner in that place (cap on) and a foreigner, `friend`, where the learner was.
export const learner = { woman: false, swap: false }
const mine = (you) => Boolean(you) !== Boolean(learner.swap)
// Is this body orange in the end?
export const isLearner = (who) => who === (!learner.swap ? 'you' : learner.swap === true ? 'her' : learner.swap)
export const traded = (draw, who = true) => () => { learner.swap = who; try { return draw() } finally { learner.swap = false } }
export const bean = (who, x, y, o = {}) => {
  if (typeof who === 'object') return bean(who.who, who.x, who.y, who)
  if (learner.swap) {
    const [other, stranger] = learner.swap === true ? ['her', 'him'] : [learner.swap, 'friend']
    if (who === other && ['driver', 'waiter', 'vendor', 'police', 'doc', 'boss'].includes(who)) o = { hat: who, ...o }
    who = who === 'you' ? stranger : who === other ? 'you' : who
  }
  else if (learner.woman && who === 'her') who = 'him'
  if (!HAIR[who]) throw new Error(`no one called "${who}"`)
  const b = { w: 44, h: 62, dir: 1, lean: 0, ...o, who, x, y }; b.k = clamp(b.w / 44, .62, 1.2)
  const shape = d(b, BODY) + 'Z'
  const inner = (b.halo ? path(shape, { s: P, w: b.halo }) : '') + (b.behind ?? '') + path(shape, who === 'you' ? { f: Y, s: 'none' } : { f: P }) + HAIR[who](b) + (b.hat ? HAIR[b.hat](b) : '') + (b.face === false ? '' : face(b)) + (b.front ?? '')
  return b.lean ? `<g transform="rotate(${b.lean} ${r(x)} ${r(y)})">${inner}</g>` : inner
}
export const SIZE = { L: { w: 52, h: 80 }, M: { w: 44, h: 60 }, Q: { w: 46, h: 48 }, S: { w: 36, h: 46 }, XS: { w: 28, h: 33 } }
export const helmet = (b) => path(d({ w: 44, h: 62, dir: 1, ...b }, [['M', .52, .8], ['C', .5, 1.2, -.5, 1.2, -.54, .74], ['Z']]), { f: P })

// ---------------------------------------------------------------- arms and hands
export const arm = (p, you) => path(p, mine(you) ? { s: Y, w: 6.5 } : { w: 5 })
export const self = (p) => path(p, learner.swap ? { w: 5 } : { s: P, w: 5 }) // HIS arm across his own body
export const palm = (x, y, a = 0) => `<ellipse cx="${r(x)}" cy="${r(y)}" rx="5.5" ry="8.5" transform="rotate(${a} ${r(x)} ${r(y)})" fill="${T}"/>`
// Palms together, with cuffs so it reads as two hands. About 25 wide and 30 high at scale 1.
export const sompeah = (x, y, s = 1) => group(x, y, s, 0, path('M0-15Q-4-15-4.500-6L-6 0Q-7 4-10 7L-5 13Q0 9 0 5ZM0-15Q4-15 4.500-6L6 0Q7 4 10 7L5 13Q0 9 0 5Z', { f: T, w: 4 }) + path('M-12.500 8L-6 15.500M12.500 8L6 15.500', { w: 4.5 }))
export const stopHand = (x, y, s = 1, you) => group(x, y, s, 0, path('M-10 18V-10Q-10-20 1-20Q12-20 12-10V0L16-5Q20-9 23-6Q25-3 22 1L13 14V18Z', { f: mine(you) ? Y : T }) + path('M-3-9V0M5-9V0', { w: 3.5, s: mine(you) ? P : I }))
export const thumb = (x, y, s = 1, you, down) => group(x, y, s, down ? 180 : 0, path('M-14-2H-5L2-16Q9-17 8-9L6-3H13Q18-2 17 3L14 13Q13 16 9 16H-14Z', { f: mine(you) ? Y : T }) + path('M-5-2V16', { w: 4 }))
// A wide paper price tag along the bottom of a card. Its hole is a ring well clear of the digits: a dot there reads as a decimal point.
export const priceTag = (s) => { const n = s.length, z = n > 5 ? 23.5 : n > 3 ? 27.5 : 38, t = n > 5 ? 1.3 : n > 3 ? 1.12 : 1
  return path('M20 69H105Q113 69 113 77V105Q113 113 105 113H20L7 101V81Z', { f: P, w: 6 }) + `<circle cx="17" cy="91" r="3.500" stroke-width="3.500"/><g transform="translate(68 91) scale(1 ${t})">${txt(s, 0, z * .355, z)}</g>` }
export const ears = (x, y) => path(`M${x - 9} ${y + 3}L${x - 14} ${y - 20}a5 5 0 0 1 9.5-2.500L${x} ${y - 7}L${x + 4.5} ${y - 22.5}a5 5 0 0 1 9.500 2.500L${x + 9} ${y + 3}q-9 8-18 0Z`, { f: T })

// ---------------------------------------------------------------- bubbles
export const bubble = (x, y, w, h, tx, px, py, you, rr = 14) => {
  if (learner.swap) you = !you
  // The tail starts on the straight part of the edge: nearer to a corner, the outline would overshoot it.
  const b = y + h, R = x + w, half = Math.min(6, w / 2 - rr), t = Math.min(Math.max(tx, x + rr + half), R - rr - half)
  return path(`M${x + rr} ${y}H${R - rr}Q${R} ${y} ${R} ${y + rr}V${b - rr}Q${R} ${b} ${R - rr} ${b}H${r(t + half)}L${px} ${py}L${r(t - half)} ${b}H${x + rr}Q${x} ${b} ${x} ${b - rr}V${y + rr}Q${x} ${y} ${x + rr} ${y}Z`, { f: P, s: you ? Y : '' })
}
export const cloud = (x, y, k = 1, you) => (mine(you) ? `<g stroke="${Y}">` : '') + path(`M${r(x - 26 * k)} ${r(y + 14 * k)}a${13 * k} ${13 * k} 0 0 1-2-${25 * k}a${17 * k} ${17 * k} 0 0 1 ${30 * k}-${8 * k}a${14 * k} ${14 * k} 0 0 1 ${24 * k} ${10 * k}a${12 * k} ${12 * k} 0 0 1-1 ${23 * k}Z`, { f: P }) + (mine(you) ? '</g>' : '')

// ---------------------------------------------------------------- signs, one meaning each (table in KIT.md)
export const heart = (x, y, s, f = Y) => `<path d="M${r(x)} ${r(y + s * .8)}C${r(x - s * 1.5)} ${r(y - s * .2)} ${r(x - s * .6)} ${r(y - s * 1.1)} ${r(x)} ${r(y - s * .3)}C${r(x + s * .6)} ${r(y - s * 1.1)} ${r(x + s * 1.5)} ${r(y - s * .2)} ${r(x)} ${r(y + s * .8)}Z" fill="${f}"${f === S ? ' stroke-width="4.5"' : ' stroke="none"'}/>`
export const spark = (x, y, s, f = Y) => `<path d="M${r(x)} ${r(y - s)}Q${r(x)} ${r(y)} ${r(x + s)} ${r(y)}Q${r(x)} ${r(y)} ${r(x)} ${r(y + s)}Q${r(x)} ${r(y)} ${r(x - s)} ${r(y)}Q${r(x)} ${r(y)} ${r(x)} ${r(y - s)}Z" fill="${f}" stroke="${f}" stroke-width="2"/>`
export const drop = (x, y, ink, f) => `<path d="M${r(x)} ${r(y - 7)}q-9 12 0 13q9-1 0-13Z" fill="${f ?? (mine(!ink) ? Y : I)}" stroke="none"/>`
export const burst = (x, y, s = 1, c = I) => path(`M${r(x)} ${r(y)}V${r(y - 8 * s)}M${r(x - 13 * s)} ${r(y + 3 * s)}l${-5 * s} ${-6 * s}M${r(x + 13 * s)} ${r(y + 3 * s)}l${5 * s} ${-6 * s}`, { s: c === I ? '' : c })
export const bolt = (x, y, s = 1) => `<g transform="translate(${r(x)} ${r(y)}) scale(${s})">` + path('M4-14L-8 3H-1L-4 14L9-4H2Z', { f: I, w: 2.5 }) + '</g>'
export const swirl = (x, y, s = 1, c = I) => `<g transform="translate(${r(x)} ${r(y)}) scale(${s})">` + path('M1 1C1-3 8-2 7 3C6 9-5 8-6 0C-7-10 10-13 13-1', { s: c === I ? '' : c, w: 4.5 / s }) + '</g>'
export const zzz = (x, y, c = I) => path(`M${r(x)} ${r(y)}h9l-9 11h9M${r(x + 15)} ${r(y - 15)}h7l-7 8.500h7`, { s: c === I ? '' : c, w: 4.5 })
export const music = (x, y, s = 1, c = I) => `<g transform="translate(${r(x)} ${r(y)}) scale(${s})">` + path('M-5 9V-11L10-14V6', { s: c === I ? '' : c, w: 4.5 / s }) + `<ellipse cx="-9" cy="10" rx="5.500" ry="4.500" fill="${c}" stroke="none"/><ellipse cx="6" cy="7" rx="5.500" ry="4.500" fill="${c}" stroke="none"/></g>`
export const steam = (x, y, s = 1) => path(`M${r(x - 9 * s)} ${r(y)}q${-6 * s}-6 0-12t0-12M${r(x + 9 * s)} ${r(y)}q${-6 * s}-6 0-12t0-12`, { w: 4.5 })
export const snow = (x, y, s = 1, c = I) => path([0, 60, 120].map((a) => { const u = 11 * s * Math.sin(rad(a)), v = 11 * s * Math.cos(rad(a)); return `M${r(x - u)} ${r(y - v)}L${r(x + u)} ${r(y + v)}` }).join(''), { s: c === I ? '' : c, w: 4.5 })
// "?" and "!" are the speaker's: orange for the learner, ink for others, also when they trade places.
const whose = (c) => (!learner.swap ? c : c === Y ? I : c === I ? Y : c)
export const ask = (x, y, z = 42, c = Y) => txt('?', x, y, z, whose(c))
export const bang = (x, y, z = 42, c = Y) => txt('!', x, y, z, whose(c))
export const cross = (x, y, s = 1, c = I, w = 6) => path(`M${r(x - 10 * s)} ${r(y - 10 * s)}L${r(x + 10 * s)} ${r(y + 10 * s)}M${r(x + 10 * s)} ${r(y - 10 * s)}L${r(x - 10 * s)} ${r(y + 10 * s)}`, { s: c === I ? '' : c, w })
export const tick = (x, y, s = 1, c = I, w = 6) => path(`M${r(x - 11 * s)} ${r(y)}l${8 * s} ${8 * s}L${r(x + 12 * s)} ${r(y - 9 * s)}`, { s: c === I ? '' : c, w })
export const tickDashed = (x, y, s = 1, c = I) => path(`M${r(x - 24 * s)} ${r(y - 2 * s)}l${4 * s} ${4 * s}M${r(x - 12 * s)} ${r(y + 9 * s)}l${7 * s} ${7 * s} ${6 * s}-${8 * s}M${r(x + 9 * s)} ${r(y - 4 * s)}l${6 * s}-${8 * s}M${r(x + 22 * s)} ${r(y - 21 * s)}l${3 * s}-${4 * s}`, { s: c === I ? '' : c, w: 6 })
// badge: an orange disc that answers the picture. kind: yes no clock ? ! + - more (loop)
export const badge = (kind, x = 90, y = 90, q = 23) => {
  const k = q / 25, l = (p, w = 7.5) => path(p, { s: P, w: w * k }), c = (u, v) => `${r(x + u * k)} ${r(y + v * k)}`
  return `<circle cx="${r(x)}" cy="${r(y)}" r="${q}" fill="${Y}"/>` + ({
    yes: () => l(`M${c(-11, 1)}L${c(-3, 9)}L${c(12, -9)}`), no: () => l(`M${c(-9, -9)}L${c(9, 9)}M${c(9, -9)}L${c(-9, 9)}`),
    clock: () => l(`M${c(0, -14)}V${r(y + 1 * k)}L${c(9, 7)}`, 6.5), '+': () => l(`M${c(-12, 0)}H${r(x + 12 * k)}M${c(0, -12)}V${r(y + 12 * k)}`), '-': () => l(`M${c(-12, 0)}H${r(x + 12 * k)}`),
    '?': () => txt('?', x, y + 14 * k, r(40 * k), P), '!': () => txt('!', x, y + 14 * k, r(40 * k), P),
    more: () => l(`M${c(10, -6)}A${r(11.5 * k)} ${r(11.5 * k)} 0 1 0 ${c(11, 5)}M${c(11.5, -14)}V${r(y - 5 * k)}H${r(x + 2 * k)}`, 5.5),
  }[kind] ?? (() => { throw new Error(`no badge "${kind}"`) }))()
}
// arrow: a curve from (x1,y1) to (x2,y2), bent by `bend` (positive bows upward when it runs left to right)
export const arrow = (x1, y1, x2, y2, bend = 0, c = Y, w = 6.5) => {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, qx = mx + (dy / L) * bend * 2, qy = my - (dx / L) * bend * 2
  const a = Math.atan2(y2 - qy, x2 - qx), h = 12, p = (t) => `${r(x2 - h * Math.cos(a + t))} ${r(y2 - h * Math.sin(a + t))}`
  return path(`M${r(x1)} ${r(y1)}Q${r(qx)} ${r(qy)} ${r(x2)} ${r(y2)}M${p(.62)}L${r(x2)} ${r(y2)}L${p(-.62)}`, { s: c === I ? '' : c, w })
}
export const speed = (x, y, dir = -1, s = 1) => path(`M${r(x)} ${r(y - 9 * s)}h${12 * s * dir}M${r(x + 5 * dir)} ${r(y)}h${15 * s * dir}M${r(x)} ${r(y + 9 * s)}h${12 * s * dir}`)
export const ground = (y = 113, a = 6, b = 114) => path(`M${a} ${y}H${b}`)
// clock(h, m): a big round clock showing a real time · cal(text): a calendar page with +1, -1, 7 … on it
export const clock = (h, m = 0, x = 60, y = 60, q = 50, fill = P) => { const A = rad((h % 12) * 30 + m / 2), B = rad(m * 6), c = fill === Y ? P : I
  return `<circle cx="${x}" cy="${y}" r="${q}" fill="${fill}"${q > 30 ? ' stroke-width="6"' : ''}/>` + path([0, 90, 180, 270].map((t) => `M${r(x + (q - 11) * Math.sin(rad(t)))} ${r(y - (q - 11) * Math.cos(rad(t)))}h.1`).join(''), { s: c, w: q > 30 ? 7 : 4 }) + path(`M${x} ${y}L${r(x + q * .62 * Math.sin(B))} ${r(y - q * .62 * Math.cos(B))}`, { s: c, w: q > 30 ? 6 : 4.5 }) + path(`M${x} ${y}L${r(x + q * .4 * Math.sin(A))} ${r(y - q * .4 * Math.cos(A))}`, { s: fill === Y ? P : Y, w: q > 30 ? 9 : 6 }) }
export const cal = (s = '', x = 60, y = 60, k = 1, z = 50) => `<g transform="translate(${r(x)} ${r(y)}) scale(${k})" stroke-width="${r((k > .7 ? 6 : 5) / k)}"><path d="M-51-12H51V37Q51 51 37 51H-37Q-51 51-51 37Z" fill="${Y}" stroke="none"/><path d="M-51-12H51V-26Q51-40 37-40H-37Q-51-40-51-26Z" fill="${P}"/><rect x="-51" y="-40" width="102" height="91" rx="14"/><path d="M-24-51V-29M24-51V-29"/>${s === '' ? '' : txt(s, 0, 38, z, P)}</g>`

export const svg = (s) => `<svg viewBox="0 0 120 120" fill="none" stroke="var(--ink)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`
