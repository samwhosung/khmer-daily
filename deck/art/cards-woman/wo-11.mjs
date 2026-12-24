// A woman's own drawings, test round, batch 11: making up. Here `you` is her and `him` is her partner.
import * as K from '../kit.mjs'
import * as Q from '../poses.mjs'
const { bean, arm, path, P } = K
export default {
  'lets-not-fight': () => { const h = { who: 'him', x: 88, y: 113, w: 44, h: 60, dir: -1, brow: 'mad', ey: .72, md: .19, mouth: 'flat' }
    return bean('you', 24, 113, { w: 38, h: 62, brow: 'sorry', ey: .64, mouth: 'smile' }) + path('M51 9Q67 2 82 9T113 9V27Q98 34 82 27T51 27Z', { f: P }) + path('M51 7V113') + bean(h) + Q.crossed(h) + arm('M35 92Q44 96 51 88', 1) },
}
