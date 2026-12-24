// Interface text: the numbers to call (Khmer Daily only: whoever uses English Daily can call in Khmer).
const en = {
  numbers: 'Emergency numbers',
  ambulance: 'Ambulance',
  police: 'Police',
  fire: 'Fire',
  call: (who: string, number: string) => `Call ${who}: ${number}`,
  foreigners: 'Police hotline for foreigners',
  /** What the travel advice of the UK and Australia warns about. */
  warning: 'Calls sometimes go unanswered, and the person who answers may not speak English. Ask someone near you to call. If someone is hurt or sick outside Phnom Penh, call or go to a hospital directly.',
}

export default { en, km: en }
