// A woman's drawings after the picture test, batch 9: `you` is her, `him` her partner (KIT.md, section 9).
import * as K from '../kit.mjs'
const { bean, bubble, dot, path, txt, Y } = K
// a grandmother small enough for a bubble: thin glasses
const oldie = (x, y) => bean('any', x, y, { w: 34, h: 32, ey: .6, md: .27, eyes: 'none', front: dot(x + 1, y - 35, 6) + [x - 6, x + 8].map((u) => `<circle cx="${u}" cy="${y - 19}" r="6" stroke-width="3"/>`).join('') + path(`M${x - 6} ${y - 19}h.1M${x + 8} ${y - 19}h.1`, { w: 4.5 }) })
export default {
  // a sum: she + he, and in her bubble what it makes
  'make-a-baby': () => bubble(14, 5, 92, 53, 31, 30, 68, 1) + txt('=', 38, 42, 34, Y) + bean('baby', 74, 51, { w: 40, h: 34, ey: .64, md: .24 }) + bean('you', 28, 113, { w: 42, h: 41, eyes: 'wink', mouth: 'grin' }) + txt('+', 60, 102, 30, Y) + bean('him', 92, 113, { w: 42, h: 38, dir: -1, eyes: 'wide', look: 2, mouth: 'grin', ey: .62, md: .26, blush: 1 }),
  // the family tree is what she tells him, so he stands outside it
  'hes-my-cousin': () => bubble(5, 5, 110, 65, 28, 28, 77, 1) + path('M42 27H24V32M76 27H95V32') + oldie(59, 53) + bean('you', 23, 63, { w: 23, h: 26, md: .24 }) + bean('friend', 95, 63, { w: 22, h: 22, md: .24 }) + bean('you', 29, 113, { w: 40, h: 33, eyes: 'happy', mouth: 'grin', ey: .72, md: .27 }) + bean('him', 88, 113, { w: 42, h: 30, dir: -1, eyes: 'wide', look: 2, mouth: 'small', ey: .56, md: .28 }),
}
