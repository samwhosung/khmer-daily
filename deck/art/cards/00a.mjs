import * as K from '../kit.mjs'
const { group, path, priceTag, thing, txt, I, Y, P, S } = K
// a bare number, as big as the square allows; two digits are stretched tall, as in 00b
const num = (s) => { const two = s.length > 1, z = !two ? 150 : s[0] === '1' ? 95 : 88; return `<g transform="translate(60 60) scale(1 ${two ? 1.35 : 1})">${txt(s, 0, z * .355, z, Y)}</g>` }
// a banknote, 43 high; the value goes on top
const note = (y, f) => `<rect x="7" y="${y}" width="106" height="37" rx="6" fill="${f}" stroke-width="6"/>`
// a big ice cube, 50 wide, two glints on its side
const ice = (x, y, a) => group(x, y, 1, a, path('M-22-12L0-1V25L-22 13Z', { f: Y }) + path('M22-12L0-1V25L22 13Z', { f: Y }) + path('M0-23L22-12L0-1L-22-12Z', { f: P }) + path('M-15 7L-9 1M-13 15L-7 9', { s: P, w: 4.5 }))
// a beer can, 34 wide
const can = (x) => group(x, 1.5, 1, 0, path('M-11 10L-14.500 17V50Q-14.500 56 0 56T14.500 50V17L11 10Z', { f: Y }) + `<ellipse cy="10.500" rx="11" ry="4.500" fill="${P}"/>` + path('M-7 31C-11 31-11 24-6 24C-5 19 2 19 2 22C7 20 9 29 4 31ZM-6 33.500H3V45Q3 47 1 47H-4Q-6 47-6 45Z', { f: P, s: 'none' }) + path('M4 36H5.500Q8 36 8 38.500V40Q8 42.500 5.500 42.500H4', { s: P, w: 3 }))

export default {
  ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 20, 30, 40, 50].map((n) => ['n' + n, () => num(String(n))])),
  'price-1000': () => ice(31, 32, -6) + ice(89, 32, 6) + path('M60 43C63.500 49.500 65 52 65 55A5 5 0 0 1 55 55C55 52 56.500 49.500 60 43Z', { f: I, s: 'none' }) + priceTag('1,000'),
  'price-1500': () => thing('baguette', 60, 33, 1.5, 28, Y) + priceTag('1,500'),
  'price-10000': () => thing('tuktuk', 60, 32.5, 1, 0, Y) + priceTag('10,000'),
  'price-15000': () => [22, 60, 98].map((x) => group(x, 1.5, 1, 0, path('M-11 10L-14.500 17V50Q-14.500 56 0 56T14.500 50V17L11 10Z', { f: Y }) + `<ellipse cy="10.500" rx="11" ry="4.500" fill="${P}"/>` + K.dot(0, 39, 7.5, P) + path('M1 28Q2 21 9 21Q9 28 1 28Z', { f: P, s: 'none' }))).join('') + priceTag('15,000'),
  'price-1-dollar-2000': () => note(7, Y) + path('M16 19Q22 19 22 14M104 19Q98 19 98 14M16 32Q22 32 22 37M104 32Q98 32 98 37', { s: P, w: 4 }) + `<ellipse cx="60" cy="25.500" rx="19" ry="15.500" fill="${P}" stroke="none"/>` + txt('$1', 60, 34.5, 25) + path('M60 54V66M54 60H66', { w: 6 }) + note(76, S) + txt('2,000', 60, 105.5, 31),
  half: () => path('M60 7A53 53 0 0 0 60 113Z', { f: Y, w: 6 }) + path('M71 8A53 53 0 0 1 71 112', { w: 6, dash: '9.5 12.97' }),
}
