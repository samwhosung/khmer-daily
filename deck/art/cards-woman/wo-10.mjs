// A woman's own drawings, test round, batch 10. Here `you` is her and `him` is her partner.
import * as K from '../kit.mjs'
const { bean, bubble, thing, arm, stopHand } = K
export default {
  // one hand raised, as for an oath
  'nephew-promise': () => arm('M32 98Q15 100 16 88', 1) + stopHand(15, 77, .7, 1) + bean('you', 49, 113, { w: 42, h: 46 }) + bean('mom', 97, 113, { w: 36, h: 52, dir: -1, eyes: 'happy', blush: 1 }) + bubble(6, 5, 80, 50, 48, 49, 63, 1) + bean('him', 29, 48, { w: 29, h: 32 }) + thing('shield', 63, 30, .64),
}
