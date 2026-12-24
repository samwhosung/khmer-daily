// Interface text: the Emergency page (Khmer Daily only: whoever uses English Daily can call in Khmer).
const en = {
  title: 'Emergency',
  /** On top of the emergencies theme in the phrasebook: the way to this page. */
  numbers: 'Emergency numbers',
  numbersSub: (numbers: string) => `${numbers}, and phrases to show someone`,
  ambulance: 'Ambulance',
  police: 'Police',
  fire: 'Fire',
  call: (who: string, number: string) => `Call ${who}: ${number}`,
  foreigners: 'Police hotline for foreigners',
  /** What the travel advice of the UK and Australia warns about. */
  warning: 'Calls sometimes go unanswered, and the person who answers may not speak English. Ask someone near you to call. If someone is hurt or sick outside Phnom Penh, call or go to a hospital directly.',
  phrases: 'Tap a phrase to show it to someone. ▶ says it out loud.',
  checked: 'Numbers checked in December 2026 against the travel advice of the UK, Australia, Canada and Singapore.',
}

export default { en, km: en }
