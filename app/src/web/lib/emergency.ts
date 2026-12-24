// The numbers to call in Cambodia (components/phrases/EmergencyNumbers), and the phrases that matter most in an emergency
// (deck/khmer/emergency.yaml): their sounds are saved early, and the search has them first.
import { noteAudio, phrasebookSide, type Deck } from '@shared/content'
import { getNote } from './content'

/**
 * Checked on 2026-12-23: the travel advice of the UK, Canada and Singapore and the Australian embassy in
 * Phnom Penh all give these three (Canada and Singapore add 666 for fire). The two lines for foreigners are on
 * the last two; neither says in which languages or at what hours, so the app doesn't either. The tourist
 * police is left out: every source has another number.
 */
export const NUMBERS = [
  { key: 'ambulance', number: '119' },
  { key: 'police', number: '117' },
  { key: 'fire', number: '118' },
] as const
export const FOREIGNERS_LINES = [
  { number: '031 201 2345', dial: '+855312012345' },
  { number: '031 601 2345', dial: '+855316012345' },
] as const

/** What someone types into the phrasebook's search who needs the numbers: they stand above what it finds. */
export const wantsEmergency = (query: string): boolean => /\b(emergency|emergencies|ambulance|police|fire)\b|^\s*11[789]\s*$/i.test(query)

export const emergencyAudio = (deck: Deck): string[] =>
  (deck.emergency ?? []).flatMap((s) => s.notes).flatMap((id) => getNote(deck, id) ?? []).map((n) => noteAudio(n, phrasebookSide(n)).audio)
