import * as K from '../kit.mjs'
const { bean, thing } = K
// Her own: `you` is her, `him` is her partner. Nothing is traded here.
export default {
  'kiss-me-here': () => bean('you', 33, 113, { w: 52, h: 60, eyes: 'wide', look: 1, lookY: -3, mouth: 'smirk', ey: .54, md: .24 }) + thing('pin', 33, 35, 1) + bean('him', 91, 113, { w: 44, h: 74, dir: -1, lean: -6, gx: .02, eyes: 'shut', mouth: 'none', ey: .74, front: thing('lips', 88, 80, .42) }),
}
