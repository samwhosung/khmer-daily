// English Daily: Khmer Daily's drawings with the places traded (KIT.md section 10).
// export default trade({ 'en-hot-or-iced': ['hot-or-iced', 'waiter'], … }): the one named is now the learner, the learner a
// foreigner (`friend`); true instead of a name trades the couple. A third entry: { fit: [scale, dx, dy] } pulls a picture
// in whose new hair or cap would stick out, { ink: true } blackens what stayed orange in a picture without the learner.
import { readdirSync } from 'node:fs'
import { I, traded, Y } from './kit.mjs'
const dir = new URL('cards/', import.meta.url), cards = {}
for (const f of readdirSync(dir).filter((f) => f.endsWith('.mjs') && !f.startsWith('_'))) Object.assign(cards, (await import(new URL(f, dir))).default)
export const trade = (list) => Object.fromEntries(Object.entries(list).map(([id, [from, who = true, { fit, ink } = {}]]) => {
  if (!cards[from]) throw new Error(`${id}: no drawing ${from}`)
  const draw = traded(typeof cards[from] === 'function' ? cards[from] : () => cards[from], who)
  return [id, () => { const s = ink ? draw().replaceAll(Y, I) : draw(); return fit ? `<g transform="translate(${fit[1]} ${fit[2]}) scale(${fit[0]})">${s}</g>` : s }]
}))
