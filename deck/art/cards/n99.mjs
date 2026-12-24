import * as K from '../kit.mjs'
const { bean, path, wave, SIZE, I, P, S, T, Y } = K
import * as Q from '../poses.mjs'

export default {
  // the tag he asks about in "What's your name?", round his own neck, with his own face on it
  'my-name-is': () => bean('pal', 95, 113, { w: 38, h: 46, dir: -1, eyes: 'wide', mouth: 'grin' })
    + bean('you', 40, 113, { w: 66, h: 100, eyes: 'happy', mouth: 'grin', ey: .74 })
    + path('M14 60L34 78M66 60L46 78', { s: P, w: 6 })
    + '<rect x="16" y="76" width="48" height="31" rx="7" fill="var(--paper)" stroke="var(--ink)" stroke-width="5"/>'
    + bean('you', 29, 101, { w: 15, h: 16, eyes: 'none', mouth: 'none' }) + path('M43 87H55M43 96H52', { w: 4.5 }),
}
