// What he has met: the only phrases and words the practice games use.
import { isDialogue, wordKeys, type Note } from '@shared/content'
import { knowledgeIn } from '../knowledge'
import type { StudyData } from '../scheduler'
import { isForHim } from '../topics'

export interface Met {
  /** Every phrase and conversation he has answered at least once. One his starting level skipped counts only then. */
  seen: ReadonlySet<string>
  /** The ones a game may bring up: seen, and no card of theirs hidden ("Don't show this again"). */
  notes: ReadonlySet<string>
  /** The ones he hid, met or not: they don't come up anywhere in a game. */
  hidden: ReadonlySet<string>
  /** Seen, or left out by the starting level he picked: he says he knows them. What Mix it up builds on. */
  known: ReadonlySet<string>
  /** The words of everything he knows, as lexicon keys. Hiding a phrase doesn't unlearn its words. */
  words: ReadonlySet<string>
  /** The topics he picked (settings.topics), if he was asked. */
  topics?: readonly string[]
}

/** The words a phrase teaches. A conversation's words come from phrases. */
export const wordsOf = (n: Note): string[] => (isDialogue(n) ? [] : wordKeys(n))

export function metFrom({ deck, states, settings }: Pick<StudyData, 'deck' | 'states' | 'settings'>): Met {
  const knowledge = knowledgeIn({ deck, states, settings })
  const hidden = new Set<string>()
  const skipped = new Set<string>()
  for (const s of states.values()) {
    if (s.suspended) hidden.add(s.card.noteId)
    if (s.skipped) skipped.add(s.card.noteId)
  }
  const seen = deck.notes.filter((n) => (knowledge.get(n.id) ?? 'new') !== 'new')
  const known = [...seen, ...deck.notes.filter((n) => skipped.has(n.id) && isForHim(n.topic, settings.topics))]
  return {
    seen: new Set(seen.map((n) => n.id)),
    notes: new Set(seen.filter((n) => !hidden.has(n.id)).map((n) => n.id)),
    hidden,
    known: new Set(known.map((n) => n.id)),
    words: new Set(known.flatMap(wordsOf)),
    topics: settings.topics,
  }
}
