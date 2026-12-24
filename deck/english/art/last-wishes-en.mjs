import * as K from '../../art/kit.mjs'
import * as Q from '../../art/poses.mjs'
const { arm, arrow, ask, badge, bean, bubble, group, path, priceTag, thing, I, P, S, Y } = K
const rect = (x, y, w, h, q = 4, f = P) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`
const seller = (x, o) => ({ who: 'you', hat: 'vendor', x, y: 113, ...o })
// a bare hanger on the rail
const hook = (x, y, k) => group(x, y, k, 0, path('M0 0V-6Q0-10 4-10M0 0L-24 15H24Z', { w: 5 / k }))

export default {
  'en-shop-this-is-the-biggest': () => bean('friend', 32, 113, { w: 48, h: 76, eyes: 'wide', look: 2, lookY: -2, mouth: 'small', ey: .8, md: .16 }) + group(-1.5, 3, 1, 0, path('M20 66Q34 77 47 66L58 72L55 84L51 82L52 94Q34 98 15 94L15 82L12 84L9 72Z', { f: S })) + thing('shirt', 87, 36, .98, 0, P) + badge('no', 101, 54, 12) + bean(seller(86, { w: 40, h: 34, dir: -1, brow: 'sorry', ey: .6, md: .26, mouth: 'sad' })),
  'en-shop-dont-have-your-size': () => path('M7 9H113', { w: 6 }) + path('M21 9V17M94 9V15') + thing('shirt', 21, 27, .42) + hook(57, 23, .9) + badge('no', 57, 34, 11) + thing('shirt', 94, 33, .64) + bean(seller(30, { w: 38, h: 42, brow: 'sorry', ey: .6, mouth: 'sad' })) + bean('friend', 84, 113, { w: 40, h: 46, dir: -1, eyes: 'wide', look: 2, lookY: -2.5, mouth: 'small' }),
  'en-shop-cant-try-this-on': () => path('M10 14V113H52V14', { f: P }) + path('M7 12H56', { w: 6 }) + path('M12 13H33Q33 46 22 62Q25 88 25 113H12Z', { f: S }) + arrow(114, 24, 63, 24, 0, I, 7) + badge('no', 98, 24, 12) + bean('friend', 91, 113, { w: 40, h: 60, dir: -1, eyes: 'wide', look: 2, lookY: -1, mouth: 'sad', ey: .81, md: .14 }) + thing('shirt', 88, 95, .6, 0, P) + arm('M107 86Q105 99 94 98') + bean(seller(40, { w: 38, h: 52, brow: 'sorry', ey: .6, mouth: 'open' })),
  'en-online-color-might-look-different': () => rect(8, 6, 42, 62, 8) + path('M25 60H33', { w: 4 }) + thing('dress', 29, 31, .64, 0, Y) + path('M56 31q5-6 9-1t9-1M56 42q5-6 9-1t9-1', { s: Y, w: 5.5 }) + thing('dress', 91.5, 36, .9) + (() => { const b = { who: 'you', x: 60, y: 113, w: 46, h: 44, brow: 'sorry', ey: .6, mouth: 'smile', gx: 0 }; return bean(b) + Q.shrug(b) })(),
  'en-online-delivery-isnt-included': () => thing('dress', 28, 33, .92, 0, Y) + badge('yes', 45, 51, 11) + thing('moto', 88, 37, .78, 0, S) + rect(62, 8, 23, 20, 2, S) + path('M73.500 8V15', { w: 4.5 }) + badge('no', 104, 50, 11) + priceTag('$15'),
  'en-online-where-is-your-shop': () => bubble(6, 6, 74, 46, 24, 24, 62) + thing('shop', 32, 29, .62) + ask(65, 43, 38, I) + bean('friend', 24, 113, { w: 36, h: 42, eyes: 'wide', look: 2, mouth: 'open' }) + bean('you', 60, 113, { w: 31, h: 46, eyes: 'happy', mouth: 'grin', ey: .74 }) + rect(80, 58, 33, 53, 5) + thing('shirt', 96.5, 83, .42) + path('M93 103H100', { w: 4 }) + path('M85 43H108L114 58Q113 66 106 66T96.500 61Q94 66 87 66T79 58Z', { f: S }) + arm('M66 101Q74 106 82 100', 1),
  'en-i-got-promoted': () => path('M7 113V96H42V80H113V113Z', { f: S }) + bean('bro', 23, 96, { w: 28, h: 38, eyes: 'wide', look: 2, lookY: -2, mouth: 'open' }) + (() => { const b = { who: 'you', x: 80, y: 80, w: 42, h: 58, eyes: 'happy', mouth: 'grin', gx: 0, ey: .78, md: .17 }; return bean(b) + Q.up(b) })() + path('M77 59H83L86 71L80 76L74 71Z', { f: I, w: 2 }) + arrow(16, 44, 34, 12, 5),
}
