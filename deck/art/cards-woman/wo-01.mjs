import * as K from '../kit.mjs'
const { arm, bean, group, heart, S } = K
export default {
  'love-you-too': () => arm('M42 98Q66 92 48 48') + arm('M80 98Q54 92 74 48', 1) + bean('him', 27, 113, { w: 38, h: 50, eyes: 'happy', mouth: 'grin', blush: 1, ey: .66 }) + bean('you', 94, 113, { w: 38, h: 54, dir: -1, eyes: 'happy', mouth: 'grin' }) + group(45, 30, 1, 10, heart(0, 0, 22, S)) + group(78, 30, 1, -10, heart(0, 0, 24)),
}
