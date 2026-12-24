// Parts of the body on plain faceless figures: figure_part has only that part coloured, the rest stays white. For cards without a bean.
const W = 'var(--paper)'
const p = (d, f = W) => '<path fill="' + f + '" d="' + d + '"/>'
const flip = (s) => s + '<g transform="scale(-1 1)">' + s + '</g>'
const fine = (d) => '<path stroke="CONTRAST" sw="4.5" d="' + d + '"/>'

const BUST = p('M-8-12V0C-8 7-28 2-28 17V28H28V17C28 2 8 7 8 0V-12Z')
const HEAD = (f) => flip('<circle fill="' + f + '" cx="-12" cy="-17" r="3.500"/>') + p('M0-29C9-29 12-23 11.500-17C11-10 6-6 0-6S-11-10-11.500-17C-12-23-9-29 0-29Z', f)

// From behind: hair, neck, one body outline.
const NAPE = '<circle fill="var(--ink)" cy="-22" r="6.5"/>'

const TRUNK = 'M-7-29V-24C-9-19-28-21-28-7L-19-1C-16 4-17 12-19 20H19C17 12 16 4 19-1L28-7C28-21 9-19 7-24V-29Z'
const SHORTS = p('M7-29H25Q28-29 28-26V-2Q28 1 25 1L9-2Z')
const THIGH = 'M10-26H-9C-20-26-24-18-19-9L5-4H12Z'
const CALF = 'M-19-9C-16 0-15 8-15 17L2 18C1 12 5 4 5-4Z'
const FOOT = 'M-15 15C-18 19-25 18-28 22Q-30 28-24 28H-1C5 28 5 22 2 16Z'
const TOES = 'M-21 25.200V22.800M-15 25.200V22'
const SLIM = 'M-9-13L-26-17Q-29-14-26-11L-10-6V-2C-13 3-14.500 8-14 15L-13 28H-3L-2 21H2L3 28H13L14 15C14.500 8 13 3 10-2V-6L26-11Q29-14 26-17L9-13Z'

// A fist from the lower left with its little finger up; the pair hooks two of them.
const HAND = (f) => '<g transform="translate(-12 2)rotate(28)">' + p('M-9 17H5V26H-9Z') + p('M4 6V-23C4-32 9-34 13-32L17-29.500A4.100 4.100 0 0 1 13-22.300L12-23V8Q12 18 4 18H-7Q-13 16-13 8V0Z', f) + p('M4 6V-1A4.200 4.200 0 0 0-4.500-1A4.200 4.200 0 0 0-13 1V6', f) + '<path d="M-4.500-1V6"/></g>'

export default {
  bust_neck: BUST + p('M-8-12V0C-8 4-11 5-15 6Q0 17 15 6C11 5 8 4 8 0V-12Z', 'FILL') + HEAD(W),
  bust_shoulder: BUST + flip(p('M-13 5C-20 6.500-28 8-28 18Q-20 23-13 17Q-8 11-13 5Z', 'FILL') + '<path d="M-17 20V28"/>') + HEAD(W),
  bust_head: BUST + HEAD('FILL'),
  doll_belly: p('M-12 16V28H-3V23H3V28H12V16Z') + '<circle fill="FILL" cy="7" r="15"/>' + p('M-8-13H8L15-9V1Q0-5-15 1V-9Z') + fine('M0 9V11.500') + flip(p('M-13-12C-20-12-29-2-29 4C-29 12-18 15-12 13.500A4.200 4.200 0 0 0-11.500 5.500L-16.500 4.500L-14.500-4Z')) + '<circle fill="var(--paper)" cy="-20.500" r="8"/>',
  doll_hip: p(SLIM) + '<path fill="FILL" stroke="none" d="M-12.500 3Q0 6 12.500 3C14.500 8 14 13 14 19H-14C-14 13-14.500 8-12.500 3Z"/><path d="' + SLIM + 'M-19 5C-35 8-31 20 0 20S35 8 19 5"/><circle fill="var(--paper)" cy="-22" r="7"/>',
  dollback_back: p('M-5-18V-13C-6-9-28-13-28 4V25A5 5 0 0 0-18 25V28H18V25A5 5 0 0 0 28 25V4C28-13 6-9 5-13V-18Z') + p('M-14-9C-5-10-6-12 0-12S5-10 14-9C18-3 18 8 17 20H-17C-18 8-18-3-14-9Z', 'FILL') + fine('M0-5V13M-10-1Q-5 1-7 6M10-1Q5 1 7 6') + NAPE,
  wholeleg_thigh: p(FOOT) + '<path sw="4.5" d="' + TOES + '"/>' + p(CALF) + p(THIGH, 'FILL') + SHORTS,
  wholeleg_foot: p(CALF) + p(THIGH) + p(FOOT, 'FILL') + fine(TOES) + SHORTS,
  wholeleg: p('M10-26H-9C-20-26-24-18-19-9C-16 0-15 8-15 15C-18 19-25 18-28 22Q-30 28-24 28H-1C5 28 5 22 2 16C1 12 5 4 5-1L10-6Z', 'FILL') + fine(TOES) + SHORTS,
  wholearm: p('M-20 10H1Q3 10 3 7V3L-8.8 -5.2A3.4 3.4 0 0 1 -6.1 -11.4L0.1 -8.7L-6.3 -18.5A3.3 3.3 0 0 1 -0.8 -22.1L3.7 -15.3L2.3 -25.3A3.3 3.3 0 0 1 8.8 -26.2L10.2 -16.2L12.7 -24.4A3.3 3.3 0 0 1 19 -22.5L16.3 -13.5L19.6 -17.1A3.2 3.2 0 0 1 24.3 -12.7L16 4V14Q16 26 4 26H-20Z', 'FILL') + p('M-28 6L-16 5V30L-28 28Z'),
  sole: '<ellipse fill="FILL" cx="-12" cy="-19" rx="8" ry="9.500"/><circle fill="FILL" cx="0" cy="-22.500" r="5.500"/><circle fill="FILL" cx="9" cy="-20" r="5.200"/><circle fill="FILL" cx="16.500" cy="-14.500" r="4.800"/><circle fill="FILL" cx="21.500" cy="-7.500" r="4.300"/>' + p('M-19-8C-16-17 8-18 17-8C25 1 13 8 12 18C10 31-9 31-9 18C-9 8-22 2-19-8Z', 'FILL'),
  trunkback_low: p(TRUNK) + '<path fill="FILL" stroke="none" d="M-17 6Q0 0 17 6L19 20H-19Z"/><path d="M0-14V0' + TRUNK + '"/><path sw="4.5" d="M-12-10Q-6-8-8-3M12-10Q6-8 8-3"/>' + p('M-21 19H21V28H-21Z'),
  eyeshut: '<path fill="FILL" stroke="none" d="M-26 0C-18-16 18-16 26 0C16 12-16 12-26 0Z"/><path d="M-28-1C-17 13 17 13 28-1M-21 6L-26 14M-11 10L-14 20M0 11V22M11 10L14 20M21 6L26 14M-23-15Q0-29 23-15"/>',
  pinky: p('M4 3C9 1 14-4 14-10C14-14 11-17 10-20A4.300 4.300 0 0 1 17.500-24.500C21-20 23-15 23-9C23-1 18 7 13 12Q10 19 4 20H-13Q-21 17-22 7V-4Z','FILL') + p('M-14.500-15A4.700 4.700 0 0 1-5-14V3H-14.500ZM-5-10A4.500 4.500 0 0 1 4-8V3H-5ZM-24-14A4.700 4.700 0 0 1-14.500-15V5H-24Z', 'FILL') + p('M-24-1C-15-2-6-1-1 1A4.700 4.700 0 0 1-2 10.500L-10 9.500Q-15 16-21 12Q-24 7-24-1Z', 'FILL') + p('M-16 18H8V28H-16Z'),
  pinkies: HAND('FILL') + '<g transform="scale(-1 1)">' + HAND(W) + '</g>',
  hulahoop: '<g transform="rotate(-10)"><path fill="FILL" fill-rule="evenodd" d="M-29 0A29 15 0 1 0 29 0A29 15 0 1 0-29 0ZM-22-.5A22 8.500 0 1 1 22-.5A22 8.500 0 1 1-22-.5Z"/><path d="M-12 7L-14 13M12 7L14 13M-12-8L-14-13M12-8L14-13"/></g><path d="M-28-15Q-21-24-9-26M28 15Q21 24 9 26"/>',
}
