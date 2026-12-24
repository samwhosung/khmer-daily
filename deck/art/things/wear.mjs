// Things a bean wears, and a few to hold. The veil has its own small face, which a bean in front covers; the eyeband's holes are open, so the bean's own eyes look through. veil + veilflowers and swimring + swimringfront are pairs: the first goes behind the bean, the second in front, same place and scale.
const R = (n) => String(Math.round(n * 10) / 10)
const petals = (x, y, q, p) => {
  const v = [0, 1, 2, 3, 4].map((i) => { const a = ((i * 72 - 36) * Math.PI) / 180; return R(x + q * Math.sin(a)) + ' ' + R(y - q * Math.cos(a)) })
  return `M${v[0]}${[1, 2, 3, 4, 0].map((i) => `A${p} ${p} 0 0 1 ${v[i]}`).join('')}Z`
}
const FLOWERS = `<g fill="var(--paper)"><path d="${petals(-17, -17, 6.5, 4) + petals(17, -17, 6.5, 4)}"/><path d="${petals(0, -20, 8, 5)}"/></g><g fill="FILL" stroke="none"><circle cx="-17" cy="-17" r="3"/><circle cx="17" cy="-17" r="3"/><circle cy="-20" r="3"/></g>`
// a stripe across the swim ring, from the hole's edge to the outer edge, between two angles (0 = right, 90 = nearest us)
const on = (rx, ry, cy, a) => R(rx * Math.cos((a * Math.PI) / 180)) + ' ' + R(cy + ry * Math.sin((a * Math.PI) / 180))
const stripe = (a, b) => `M${on(18, 8, -4, a)}L${on(28, 18, 0, a)}A28 18 0 0 1 ${on(28, 18, 0, b)}L${on(18, 8, -4, b)}Z`
const FRONT = `<path stroke="none" fill="CONTRAST" d="${stripe(22, 45) + stripe(78, 102) + stripe(135, 158)}"/>`
// one fat link of the necklace and its mirror image
const links = [[-23.5, -11, 75], [-18, 1, 50], [-9, 9, 25]].flatMap(([x, y, a]) => [[x, y, a], [-x, y, -a]])
const CROOK = 'M21 25L-6-13C-16-27-32-15-24-3'
export default {
  veil: '<path fill="FILL" d="M0-22C18-22 21-10 22 0C23 11 25 18 29 23Q26 30 20 27Q15 32 9 27H-9Q-15 32-20 27Q-26 30-29 23C-25 18-23 11-22 0C-21-10-18-22 0-22Z"/><ellipse fill="var(--paper)" cy="5" rx="12.500" ry="22"/><g fill="var(--ink)" stroke="none"><circle cx="-4.500" cy="2" r="2.500"/><circle cx="4.500" cy="2" r="2.500"/></g><path sw="4.5" d="M-3 9Q0 12 3 9"/>' + FLOWERS,
  veilflowers: FLOWERS,
  bow: '<path fill="FILL" d="M-4 2L-19 24L-12 21L-8 27L4 6ZM4 2L19 24L12 21L8 27L-4 6Z"/><path fill="FILL" d="M0-6C-8-18-20-25-26-20C-30-14-30 4-26 9C-20 13-8 6 0-1C8 6 20 13 26 9C30 4 30-14 26-20C20-25 8-18 0-6Z"/><path stroke="CONTRAST" sw="4.5" d="M-13-4L-19-6M13-4L19-6"/><rect fill="var(--paper)" x="-7" y="-11" width="14" height="15" rx="5"/>',
  beanie: '<path fill="FILL" d="M-22 12C-24-10-14-19 0-19C14-19 24-10 22 12Z"/><circle fill="var(--paper)" cy="-20" r="8"/><rect fill="var(--paper)" x="-28" y="8" width="56" height="19" rx="7"/><path sw="4.5" d="M-14 14V21M0 14V21M14 14V21"/>',
  partyhat: '<path fill="FILL" d="M0-19L22 22Q0 32-22 22Z"/><path stroke="CONTRAST" d="M-6-3L9 3M-13 11L16 19"/><circle fill="var(--paper)" cy="-20" r="8"/>',
  scarf: '<g transform="translate(9 0)rotate(-10)"><path sw="4.5" d="M-6 22V28M3.500 22V28M13 22V28"/><path fill="FILL" d="M-8-8H15V22H-8Z"/><path fill="CONTRAST" stroke="none" d="M-5.500 8H12.500V14.500H-5.500Z"/></g><path fill="FILL" d="M-28-22C-18-13 18-13 28-22V-5C18 5-18 5-28-5Z"/><path fill="CONTRAST" stroke="none" d="M-20-16L-13-14.500V-.500L-20-2.300ZM-3.500-13H3.500V0H-3.500ZM20-16L13-14.500V-.500L20-2.300Z"/>',
  eyeband: '<path d="M-18-1Q-27-3-29-12M-18 0Q-27 3-27 13"/><path fill="var(--ink)" fill-rule="evenodd" stroke="none" d="M-19-7Q-18-12-14-12.500Q8-16 25-13Q30-12 30-6V1Q29 12 19 12Q12 12 8 7Q4 12-3 12Q-17 12-19 3ZM-6.500 0A6.500 5.500 0 0 0 6.500 0A6.500 5.500 0 0 0-6.500 0ZM9.500 0A6.500 5.500 0 0 0 22.500 0A6.500 5.500 0 0 0 9.500 0Z"/><circle fill="FILL" cx="-19" r="4.500"/>',
  swimring: `<ellipse fill="FILL" rx="28" ry="18"/>${FRONT}<path stroke="none" fill="CONTRAST" d="${stripe(228, 250) + stripe(290, 312)}"/><ellipse rx="28" ry="18"/><ellipse fill="var(--paper)" cy="-4" rx="18" ry="8"/>`,
  swimringfront: `<path stroke="none" fill="FILL" d="M-28 0A28 18 0 0 0 28 0L18-4A18 8 0 0 1-18-4Z"/>${FRONT}<path d="M-28 0A28 18 0 0 0 28 0M18-4A18 8 0 0 1-18-4"/>`,
  necklace: '<path d="M-24-12C-27-35 27-35 24-12"/>' + links.map(([x, y, a]) => `<ellipse fill="FILL" rx="7" ry="5.5" transform="translate(${x} ${y})rotate(${a})"/>`).join('') + '<path fill="FILL" d="M0 7C5 14 10 17 10 22A10 9 0 0 1-10 22C-10 17-5 14 0 7Z"/><path fill="var(--ink)" stroke="none" d="M0-22Q0-13 9-13Q0-13 0-4Q0-13-9-13Q0-13 0-22Z"/>',
  nametag: '<path fill="FILL" d="M-20-30H-9L0-17L9-30H20L6-9H-6Z"/><rect fill="var(--paper)" x="-28" y="-9" width="56" height="38" rx="7"/><path d="M-15 18H15"/><path fill="var(--ink)" d="M-5-12H5V-6H-5Z"/>',
  cane: `<path sw="12" d="${CROOK}"/><path sw="4" stroke="FILL" d="${CROOK}"/><path sw="11.5" d="M20 23.500L21 25"/><path sw="4.5" fill="var(--paper)" d="M2-2C-1-7-6-10-9-7C-11-4-10 2-8 5C-5 7-1 4 2 1C6 4 11 6 14 3C16-1 15-6 13-9C9-11 5-7 2-2Z"/>`,
}
