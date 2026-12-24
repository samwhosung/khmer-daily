// Poses that come up again and again, drawn once. Import next to the kit: import * as Q from '../poses.mjs'
// b = one bean as an object: const h = { who: 'you', x: 36, y: 113, ...SIZE.M, mouth: 'grin' }; bean(h) + hold(h, 'mug')
// Look at them: node sheet.mjs out.png cards/_poses.mjs
import { arm, at, bean, group, I, isLearner, P, path, r, S, thing } from './kit.mjs'
const full = (b) => ({ w: 44, h: 62, dir: 1, ...b })
const line = (b, pts, w) => { const q = pts.map(([u, v]) => at(b, u, v).map(r).join(' ')); return arm(`M${q[0]}${q.length === 3 ? `Q${q[1]} ${q[2]}` : `L${q.slice(1).join('L')}`}`, b.who === 'you') }
const flip = (x, dir, s) => (dir < 0 ? `<g transform="translate(${r(2 * x)} 0) scale(-1 1)">${s}</g>` : s)

// ------------------------------------------------ on top of a bean: bean(b) + pose(b)
// hold(b, name): something held out in front at chest height. k scale, rot, out/up move it (in body widths/heights)
export const hold = (b, name, { k = .62, rot = 0, out = .86, up = .36, fill = S } = {}) => { b = full(b); const [x, y] = at(b, out, up); return thing(name, x, y, k, rot, fill) + line(b, [[.3, up - .08], [.5, up - .16], [out - (9 * k + 4) / b.w, up - .06]]) }
// raise(b, name): held up high, like a toast or a trophy
export const raise = (b, name, { k = .62, rot = 0, out = .72, up = 1.02, fill = S } = {}) => { b = full(b); const [x, y] = at(b, out, up); return line(b, [[.38, .4], [out - .02, .42], [out, up - (20 * k) / b.h]]) + thing(name, x, y, k, rot, fill) }
// call(b): phone at the ear, on the side he faces · text(b): looks at the phone in his hand
export const call = (b) => { b = full(b); const [x, y] = at(b, .5, .6); return line(b, [[.4, .26], [.72, .24], [.56, .46]]) + group(x, y, 1, b.dir * 10, `<rect x="-5.500" y="-12" width="11" height="24" rx="3.500" fill="${I}" stroke="${P}" stroke-width="3"/>`) }
export const text = (b) => { b = full(b); const [x, y] = at(b, .74, .44); return group(x, y, 1, b.dir * 14, `<rect x="-7.500" y="-13" width="15" height="26" rx="4" fill="${S}"/>`) + line(b, [[.3, .22], [.56, .16], [.7, .27]]) }
// crossed(b): arms folded · hips(b): hands on hips · shrug(b): both palms up · wave(b): one arm up, waving · up(b): both arms in the air
export const crossed = (b) => { b = full(b); const c = (p) => path(p, isLearner(b.who) ? { s: P, w: 5 } : { w: 5 }), q = (l) => l.map(([u, v]) => at(b, u, v).map(r).join(' ')); const e = b.who === 'you' ? .35 : .43, [a1, a2, a3] = q([[-e, .4], [-.2, .2], [.24, .24]]), [z1, z2, z3] = q([[e, .4], [.2, .3], [-.06, .4]]); return c(`M${a1}Q${a2} ${a3}`) + c(`M${z1}Q${z2} ${z3}`) }
export const hips = (b) => { b = full(b); return line(b, [[-.46, .5], [-.82, .34], [-.48, .18]]) + line(b, [[.44, .48], [.8, .32], [.46, .16]]) }
export const shrug = (b) => { b = full(b); return line(b, [[-.42, .28], [-.68, .18], [-.76, .42]]) + line(b, [[.42, .28], [.68, .18], [.76, .42]]) + [-1, 1].map((s) => line(b, [[s * .62, .47], [s * .76, .41], [s * .9, .47]])).join('') }
export const wave = (b, side = 1) => { b = full(b); const [x, y] = at(b, side * .84, .98); return line(b, [[side * .4, .4], [side * .78, .5], [side * .8, .9]]) + path(`M${r(x + 9 * b.dir * side)} ${r(y - 6)}q${4 * b.dir * side} 6 1 13M${r(x - 9 * b.dir * side)} ${r(y - 8)}q${-4 * b.dir * side} 5 ${-2 * b.dir * side} 11`, { w: 4 }) }
export const up = (b) => { b = full(b); return line(b, [[-.4, .46], [-.74, .62], [-.72, 1.06]]) + line(b, [[.4, .46], [.74, .62], [.72, 1.06]]) }
// point(b, x, y): a straight arm to that spot · reach(b, x, y): a soft arm
export const point = (b, x, y) => { const [u, v] = at(full(b), .3, .4); return arm(`M${r(u)} ${r(v)}L${r(x)} ${r(y)}`, b.who === 'you') }
export const reach = (b, x, y, bend = 8) => { const [u, v] = at(full(b), .3, .36); return arm(`M${r(u)} ${r(v)}Q${r((u + x) / 2)} ${r((v + y) / 2 + bend)} ${r(x)} ${r(y)}`, b.who === 'you') }
// shades(b): sunglasses on the face (they cover the eyes)
export const shades = (b) => { b = full(b); const c = b.gx ?? (b.who === 'you' ? .06 : .04), [x1, y] = at(b, c - .21, b.ey ?? .7), [x2] = at(b, c + .21, 0), k = Math.max(.75, b.w / 44), [e] = at(b, -.47, 0); return path(`M${r(x1)} ${r(y - 2)}H${r(x2)}M${r(x1)} ${r(y - 2)}L${r(e)} ${r(y - 4)}`, { w: 4 }) + [x1, x2].map((x) => `<rect x="${r(x - 7.500 * k)}" y="${r(y - 6 * k)}" width="${r(15 * k)}" height="${r(12 * k)}" rx="${r(5 * k)}" fill="${I}" stroke="none"/>` + path(`M${r(x - 2.500 * k)} ${r(y + 2 * k)}l${r(4 * k)}-${r(5 * k)}`, { s: P, w: 2.5 })).join('') }

// ------------------------------------------------ whole scenes: x = middle, y = ground
// ride('you', x, y, { dir, helmet, pass: 'her', face options }): on a moto, about 78 wide. pass = who sits behind; passFace its face options
export const ride = (who, x, y, { dir = 1, helmet, pass, passFace, passHelmet = helmet, k = 1.36, ...o } = {}) => {
  const b = { who, x: pass ? x - 6 : x - 13, y: y - 50, w: 35, h: 44, ...(helmet && { ey: .64, md: .19 }), ...o, dir: 1 }
  const c = pass && { who: pass, x: x - 33, y: y - 51, w: 33, h: 42, ...(passHelmet && { ey: .64, md: .19 }), ...passFace, dir: 1 }
  const lid = (q) => { const [a, m, n, z] = [[.56, .8], [.54, 1.32], [-.56, 1.32], [-.58, .78]].map(([u, v]) => at(q, u, v).map(r).join(' ')); return path(`M${a}C${m} ${n} ${z}Z`, { f: P }) }
  return flip(x, dir, (c ? bean(c) + (passHelmet ? lid(c) : '') : '') + bean(b) + (helmet ? lid(b) : '') + thing('moto', x, y - 27 * k, k) + arm(`M${r(b.x + 6)} ${r(y - 64)}Q${r(b.x + 14)} ${r(y - 58)} ${r(x + 6)} ${r(y - 72)}`, who === 'you') + (c ? arm(`M${r(c.x + 5)} ${r(y - 62)}Q${r(c.x + 18)} ${r(y - 52)} ${r(b.x + 5)} ${r(y - 57)}`, pass === 'you') : ''))
}
// stool('you', x, y, o): sits on a low plastic stool
export const stool = (who, x, y, o = {}) => path(`M${x - 12} ${y - 17}L${x - 16} ${y}M${x + 12} ${y - 17}L${x + 16} ${y}`) + path(`M${x - 15} ${y - 20}H${x + 15}`, { w: 8 }) + bean({ who, x, w: 42, h: 54, ...o, y: y - 22 })
// lying('you', x, y, o): flat on (x, y), head left (dir: 1) or right (dir: -1), 62 long. belly: true = face down
export const lying = (who, x, y, { dir = 1, belly, ...o } = {}) => { const w = o.w ?? 36, h = o.h ?? 62; return `<g transform="rotate(${-90 * dir} ${r(x)} ${r(y - w / 2)})">${bean({ who, x, y: y - w / 2 + h / 2, w, h, ...o, dir: belly ? -dir : dir })}</g>` }
// massage(o): someone lies on the table (head right), the masseuse works from the left. press: [x, y] where her hands are, or null
export const massage = ({ who = 'you', belly = true, press = [66, 50], face = {}, mass = {}, by = 'mass' } = {}) => path('M54 92V113M108 92V113') + lying(who, 81, 88, { belly, dir: -1, w: 36, h: 62, ...face }) + `<rect x="46" y="86" width="68" height="9" rx="4" fill="${S}"/>` + bean({ who: by, x: 27, y: 113, w: 40, h: 78, ...mass }) + (press ? arm(`M35 76Q${r((35 + press[0]) / 2)} ${press[1] + 2} ${press[0]} ${press[1]}M37 86Q${r((37 + press[0]) / 2 + 2)} ${press[1] + 14} ${press[0] + 9} ${press[1] + 1}`, by === 'you') : '')
// bed('you', o): one head on the pillow, under the blanket. The whole card's lower half; the top is free for a bubble, a moon, zzz
export const bed = (who, o = {}) => path('M9 52V113M111 76V113') + `<rect x="9" y="88" width="102" height="14" fill="${P}"/>` + `<rect x="13" y="72" width="36" height="17" rx="8" fill="${P}"/>` + (who ? lying(who, 48, 85, { w: 34, h: 60, ...o }) : '') + path('M46 102V66Q47 50 62 51Q92 53 104 68Q111 76 111 88V102Z', { f: S })
// hammock('you', o): lies back in it, head left. tip: degrees of swing
export const hammock = (who, { tip = 0, ...o } = {}) => path('M8 24V113M112 24V113') + `<g${tip ? ` transform="rotate(${tip} 60 30)"` : ''}>` + path('M8 34Q22 66 60 72T112 34', {}) + (who ? `<g transform="rotate(-52 50 70)">${bean({ who, x: 50, y: 102, w: 38, h: 68, ...o })}</g>` : '') + path('M8 34C16 62 40 80 62 80C88 80 106 60 112 34C112 78 92 104 60 104S8 78 8 34Z', { f: S }) + '</g>'
// atTable(a, b, on): two beans behind one table (objects without x, y); on = what stands on it, bottom at y 82
export const atTable = (a, b, on = '') => bean({ x: 27, y: 112, w: 40, h: 78, dir: 1, ...a }) + (b ? bean({ x: 92, y: 112, w: 40, h: 78, dir: -1, ...b }) : '') + path('M20 92V113M100 92V113') + `<rect x="5" y="83" width="110" height="10" rx="5" fill="${S}"/>` + on
// hug(a, b): side by side, wrapped round each other. a stands left, b right
export const hug = (a, b) => bean({ x: 82, y: 113, w: 46, h: 68, dir: -1, lean: -6, ...b }) + bean({ x: 42, y: 113, w: 46, h: 68, lean: 6, halo: 11, ...a }) + arm('M34 80Q54 98 90 84', a.who === 'you')
// door(x, open): a doorway standing at x, 44 wide; open shows the way through, for someone to lean out of
export const door = (x, open = true, y = 113) => (open ? `<rect x="${x - 22}" y="${y - 84}" width="44" height="84" fill="${P}"/>` + path(`M${x - 22} ${y - 84}L${x - 40} ${y - 74}V${y + 1}L${x - 22} ${y}Z`, { f: S }) : `<rect x="${x - 22}" y="${y - 84}" width="44" height="84" rx="2" fill="${S}"/><circle cx="${x + 13}" cy="${y - 40}" r="3.500" fill="${I}" stroke="none"/>`)
