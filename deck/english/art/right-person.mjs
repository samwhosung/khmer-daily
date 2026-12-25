// Redrawn after a check of every picture: who speaks, who asks, and the right numbers.
import * as K from '../../art/kit.mjs'
const { bean, bubble, thing, arm, ask, path, dot, txt, group, I, Y, P, S } = K
const rect = (x, y, w, h, q = 4, f = S) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`
// Sunday: a calendar page with the sun on it
const sunday = (x, y) => rect(x - 20, y - 15, 40, 31, 3, P) + path(`M${x - 20} ${y - 6}V${y - 15}H${x + 20}V${y - 6}Z`, { f: Y }) + path(`M${x - 10} ${y - 18}v4M${x + 10} ${y - 18}v4`) + dot(x, y + 6, 4, Y) + `<circle cx="${x}" cy="${y + 6}" r="7.5" stroke="${Y}" stroke-width="3" stroke-dasharray="0 5.89"/>`
const towers = (x, y, k) => group(x, y, k, 0, path('M-28 22V11H-26V4H-24V-3Q-23-8-20-13Q-17-8-16-3V4H-14V11H-12V1H-9.5V-8H-7V-17Q-5-25 0-31Q5-25 7-17V-8H9.5V1H12V11H14V4H16V-3Q17-8 20-13Q23-8 24-3V4H26V11H28V22Z', { f: I, s: 'none' }))
// somebody else's bare arm, held up with the fingers spread: ink first, then paper inside
const limb = (fore, fingers, thumb) => [[10, 9, ''], [0, 0, P]].map(([a, b, s]) => path(fore, { w: 14 + a, s }) + path(fingers, { w: 6.5 + b, s }) + path(thumb, { w: 7 + b, s })).join('') + path('M59 47H67V62H59Z', { f: P, s: P })
export default {
  'en-any-brothers-or-sisters': () => bubble(7, 7, 106, 53, 31, 31, 65) + bean('sis', 36, 51, { w: 25, h: 33 }) + bean('bro', 72, 51, { w: 25, h: 32, dir: -1 }) + bean('you', 54, 53, { w: 20, h: 23, halo: 7 }) + ask(99.5, 47, 36, I) + bean('friend', 31, 113, { w: 46, h: 36, mouth: 'open' }) + bean('you', 89, 113, { w: 46, h: 44, dir: -1, eyes: 'happy' }),
  'en-dlg-paying-change': () => path('M11 44Q13 32 21 25', { s: Y, w: 7 }) + path('M98 22Q106 32 105 49M96 42L105 50L112 40', { s: Y, w: 7 }) + txt('$15', 59.5, 33, 36, Y) + bean('you', 36, 113, { w: 44, h: 54, hat: 'vendor', ey: .73, md: .14 }) + bean('friend', 92.5, 113, { w: 40, h: 46, dir: -1, eyes: 'happy', mouth: 'grin' }) + rect(7, 88, 56, 25, 5) + txt('$20', 35, 108, 21),
  'en-job-boss-wants-me-sunday': () => bubble(6, 6, 108, 49, 36, 36, 64, 1) + bean('boss', 33, 48, { w: 30, h: 33, brow: 'mad', ey: .61, mouth: 'none' }) + sunday(83, 31) + thing('swimring', 38, 95) + bean('you', 38, 104, { w: 36, h: 36, mouth: 'sad' }) + thing('swimringfront', 38, 95) + thing('laptop', 94, 92, .64),
  'en-teach-me': () => bubble(6, 5, 108, 46, 24, 23, 62) + thing('cap', 38, 28, .7) + ask(84, 43, 42, I) + path('M56 99L51 113') + rect(46, 64, 50, 35, 3) + towers(62.5, 84, .45) + bean('friend', 22, 113, { w: 33, h: 39, eyes: 'wide', mouth: 'grin' }) + bean('you', 99, 113, { w: 31, h: 51, dir: -1, mouth: 'smile', halo: 7 }) + arm('M90 99Q81 98 82 86', 1),
  'en-tour-whats-this-for': () => limb('M30 100Q63 104 63 58', 'M56 48L43 27M60 46L55 17M66 46L70 16M70 48L83 24', 'M69 57L85 47') + path('M56 74H70', { w: 9 }) + path('M75 74Q85 77 84 89M75 74Q79 86 75 97', { w: 5 }) + dot(74, 74, 6.5) + bean('friend', 22, 113, { w: 34, h: 50, eyes: 'wide', lookY: 0, mouth: 'open' }) + ask(18, 46, 42, I) + bean('you', 102.5, 113, { w: 26, h: 47, dir: -1, eyes: 'happy' }),
}
