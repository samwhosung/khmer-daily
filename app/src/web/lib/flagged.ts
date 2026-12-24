// What a flag is about, as it stands on the screen: FlagSheet shows it and sends it along, /admin compares it
// with the deck of now (deploy/flags-print.mjs does the same).
import { MAX_SHOWN } from '@shared/api'
import { courseOf, face, type CardKind, type Deck } from '@shared/content'
import { getNote } from './content'
import { findSentence } from './play/mix'

export interface Shown {
  km: string
  r: string
  /** The meaning, a price's number, or the scene. */
  en: string
}

/** `id`: a phrase, a number of the drill or a made-up sentence. On a reply card it's the reply, on a scene card the scene. */
export function shownOf(deck: Deck, id: string, kind?: string | CardKind | null): Shown | undefined {
  const course = courseOf(deck)
  const of = (x: { km: string; r: string; en: string }): Shown => ({ km: x.km, r: x.r, en: face(course, x).meaning })
  const note = getNote(deck, id)
  if (note) return kind === 'reply' && note.reply ? of(note.reply) : kind === 'scene' && note.scene ? { ...of(note), en: note.scene } : of(note)
  const price = deck.drill?.prices.find((p) => p.id === id)
  if (price) return { km: price.km, r: price.r, en: price.display }
  const made = findSentence(deck, id)?.sentence
  return made && of(made)
}

/** As a flag carries it: a line each, none twice (English Daily's meaning is the Khmer). */
export const shownText = ({ km, r, en }: Shown): string => [...new Set([km, r, en])].join('\n').slice(0, MAX_SHOWN).trim()
