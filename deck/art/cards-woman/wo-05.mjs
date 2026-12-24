// A woman's drawings, second look, batch 5: two conversations with her partner. `you` is her, `him` is her partner.
import * as K from '../kit.mjs'
const { bean, bubble, thing, arm, path, group, txt, I, P, S } = K
const rect = (x, y, w, h, q, f = S) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`

export default {
  'dlg-couple-brother': () => bubble(6, 6, 108, 48, 32, 32, 60) + bean('bro', 27, 48, { w: 29, h: 32, brow: 'sorry', ey: .62, mouth: 'sad' }) + txt('$300', 78, 27, 20) + path('M52 29L104 14', { w: 4.5 }) + txt('$100', 78, 49, 22)
    + bean('him', 32, 113, { w: 42, h: 42, gx: -.08, brow: 'sorry', ey: .56, md: .24, mouth: 'wave' }) + arm('M46 105Q63 107 57 97') + group(56, 91, 1, 10, `<rect x="-5.500" y="-11" width="11" height="22" rx="3.500" fill="${I}" stroke="${P}" stroke-width="3"/>`)
    + bean('you', 93, 113, { w: 40, h: 52, dir: -1, eyes: 'happy', ey: .8, md: .17 }) + rect(79, 92, 29, 19, 5) + path('M108 97.500H100V105H108', { f: P, w: 4.5 }) + arm('M76 94Q73 106 86 103', 1),
  'dlg-couple-dinner': () => bean('you', 24, 113, { w: 36, h: 54, ey: .64, gx: 0, mouth: 'wave', brow: 'sorry' }) + thing('chefhat', 24, 43, .66) + path('M45 71Q54 59 65 69L72 63V81L65 76Q54 85 45 71Z', { f: I }) + K.cross(54, 70, .3, P, 3.5) + path('M43 84H75Q74 99 65 99H53Q44 99 43 84Z', { f: S }) + path('M44 90L30 96', { w: 6 }) + path('M55 53q-6-6 0-12t0-12')
    + bean('him', 97, 113, { w: 32, h: 47, dir: -1, ey: .62, mouth: 'grin' }) + bubble(66, 5, 48, 43, 93, 95, 54) + thing('noodles', 90, 27, .56),
}
