// Starred phrases. They live in the event log (`save` / `unsave` on one of the phrase's cards), so they
// sync and merge like answers do. The latest of the two wins, whichever device it came from.
import { useMemo } from 'react'
import type { StudyEvent } from '@shared/api'
import { cardId, parseCardId, type Note } from '@shared/content'
import { cardAction, useEventLog } from './events'

/** The note ids that are saved now, last saved first. `events` in log order. */
export function savedNotes(events: readonly StudyEvent[]): string[] {
  const saved = new Set<string>()
  for (const e of events) {
    if (e.kind !== 'save' && e.kind !== 'unsave') continue
    const { noteId } = parseCardId(e.cardId)
    // By note, not card: a phrase that gains a listen card later keeps its star.
    saved.delete(noteId)
    if (e.kind === 'save') saved.add(noteId)
  }
  return [...saved].reverse()
}

export function useSaved(): string[] {
  const { events } = useEventLog()
  return useMemo(() => savedNotes(events), [events])
}

export const setSaved = (note: Pick<Note, 'id' | 'dir'>, on: boolean): Promise<void> =>
  cardAction(cardId(note.id, note.dir.includes('L') ? 'listen' : 'say'), on ? 'save' : 'unsave')
