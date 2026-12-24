import * as K from '../../art/kit.mjs'
import { trade } from '../../art/trade.mjs'
const { bean, bubble, thing, arm, ask, badge, path, drop, dot, snow, txt, I, Y, P, S } = K
const next = (x, y, s = '') => path(`M${x} ${y}h8M${x + 4} ${y - 5}l5 5-5 5`, { w: 4.5, s })
const rect = (x, y, w, h, q = 4, f = P) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`
// a snowflake with barbs: snow() alone reads as an asterisk on a bottle
const flake = (x, y) => K.group(x, y, 1, 0, [0, 60, 120, 180, 240, 300].map((a) => `<g transform="rotate(${a})">${path('M0 0V-15M-4.500-14L0-9.500L4.500-14', { w: 4 })}</g>`).join(''))
export default {
  ...trade({
    'en-dont-speak-english': ['cant-speak-english', 'vendor'],
    'en-repair-motorbike-wont-start': ['moto-wont-start', 'friend', { fit: [0.96, 1, 4] }],
  }),
  // the octagon with a bar is the brake sign of Khmer Daily's brakes-dont-work
  'en-repair-check-the-brakes': () => bubble(6, 6, 100, 52, 21, 18, 65) + path('M51 43L60 49', { w: 9 }) + `<circle cx="36" cy="32" r="19" fill="${P}"/>` + path('M31 21H41L47 27V37L41 43H31L25 37V27Z', { f: S }) + path('M31.500 32H40.500', { w: 5 }) + ask(83, 47, 42, I) + bean('friend', 18, 113, { w: 26, h: 35, mouth: 'open' }) + thing('moto', 60, 90, .82) + bean('you', 101, 113, { w: 28, h: 44, dir: -1, eyes: 'wide', lookY: 2, mouth: 'small' }),
  // after ac-gas-ran-out-refill-it, the learner up on the stool, with a plus
  'en-house-fix-needs-refrigerant': () => path('M58 34V48') + rect(7, 7, 106, 27, 8, S) + path('M20 23H100', { w: 4.5 }) + path('M96 14.500H99', { w: 4.5 }) + bean('you', 98, 113, { w: 32, h: 40, dir: -1, mouth: 'open' }) + path('M50 58V48H66V58') + path('M50 56H66Q78 58 78 78T67 113H49Q38 110 38 78T50 56Z', { f: S }) + flake(58, 87) + badge('+', 83, 54, 13) + bean('friend', 19, 113, { w: 27, h: 44, eyes: 'wide', lookY: -2, mouth: 'wave', md: .22 }) + drop(9, 50, 1) + drop(29, 46, 1),
  'en-abroad-here-to-work': () => bubble(6, 6, 58, 50, 28, 26, 64, 1) + thing('briefcase', 35, 31, .72) + bean('police', 97, 92, { w: 33, h: 54, dir: -1, mouth: 'small', ey: .64 }) + rect(80, 86, 34, 27, 3, S) + bean('you', 25, 113, { w: 38, h: 45, mouth: 'grin' }) + arm('M38 101Q48 108 56 100', 1) + thing('passport', 59, 88, .6, 8),
  'en-this-is-my-granddaughter': () => path('M34 14H71V30M82 49H95V70') + bean('you', 24, 62, { w: 38, h: 57, eyes: 'happy', mouth: 'grin', ey: .59 }) + [19.5, 33].map((x) => `<circle cx="${x}" cy="29" r="7.500" stroke-width="3.500"/>`).join('') + bean('sis', 71, 73, { w: 29, h: 38, gx: 0 }) + bean('girl', 94, 113, { w: 28, h: 37, gx: 0, mouth: 'grin' }) + K.arrow(18, 73, 67, 103, -12),
  'en-study-in-eleventh-grade': () => path('M6 113V88H41V70H80V49H114V113Z', { f: S }) + txt('10', 23, 107, 20) + txt('11', 62, 101, 28, Y) + txt('12', 97, 82, 21) + thing('backpack', 34, 45, .7) + bean('you', 60, 69, { w: 35, h: 56, eyes: 'happy', mouth: 'grin' }),
}
