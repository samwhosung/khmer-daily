// The Emergency page (routes/Emergency): the numbers to call in Cambodia, and the phrases to say or show
// (deck/khmer/emergency.yaml). Everything on it works without signal, except the call.
import { noteAudio, phrasebookSide, type Deck, type Note } from '@shared/content'
import { getNote } from './content'

/**
 * Checked on 2026-12-23: the travel advice of the UK, Canada and Singapore and the Australian embassy in
 * Phnom Penh all give these three (Canada and Singapore add 666 for fire). The two lines for foreigners are on
 * the last two; neither says in which languages or at what hours, so the page doesn't either. The tourist
 * police is left out: every page has another number.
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

export interface EmergencySection {
  label: string
  notes: Note[]
}

export const emergencySections = (deck: Deck): EmergencySection[] =>
  (deck.emergency ?? []).map((s) => ({ label: s.label, notes: s.notes.flatMap((id) => getNote(deck, id) ?? []) })).filter((s) => s.notes.length > 0)

export const emergencyAudio = (deck: Deck): string[] =>
  emergencySections(deck).flatMap((s) => s.notes.map((n) => noteAudio(n, phrasebookSide(n)).audio))
