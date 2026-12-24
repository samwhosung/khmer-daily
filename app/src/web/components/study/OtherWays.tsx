// Other phrases that are right too, on the answer side of a say, reply or scene card. Tap one to hear it.
import { useMemo } from 'react'
import { noteAudio, type Deck, type Note } from '@shared/content'
import { getNote, useDeck } from '../../lib/content'
import { useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { Art } from '../Art'
import { Bubble, BubbleLabel } from '../Bubble'
import { KhmerBit, LINE_44 } from '../RomanText'

const MAX = 3

/** Two notes can have the same words ("How many people?" at the hotel and at the table): those are never another way to say it. */
export function otherWays(deck: Deck, ids: string[], shown?: string): Note[] {
  const said = new Set([shown?.toLowerCase()])
  return ids
    .flatMap((id) => getNote(deck, id) ?? [])
    .filter(({ r }) => !said.has(r.toLowerCase()) && said.add(r.toLowerCase()))
    .slice(0, MAX)
}

function useNotes(ids?: string[] | null, shown?: string): Note[] {
  const { deck } = useDeck()
  return deck && ids ? otherWays(deck, ids, shown) : []
}

/** Say card: phrases with the same English, equally right (`note.same`). One line, no meaning to repeat. */
export function AlsoRight({ ids, shown }: { ids?: string[]; shown: string }) {
  const notes = useNotes(ids, shown)
  const { targetLang } = useFace()
  const t = useT('study').faces
  if (!notes.length) return null
  return (
    <div className="-my-1 flex flex-wrap items-center justify-center gap-x-3 text-[16px]">
      <span className="text-[15px] text-muted">{t.alsoRight}</span>
      {notes.map((n) => (
        <KhmerBit key={n.id} r={n.r} audio={noteAudio(n, 'say').audio} lang={targetLang} className="min-h-11" />
      ))}
    </div>
  )
}

/**
 * Reply card: the deck's other answers to it, "Not yet" beside "Yes". Not the ones that are only a part of the answer shown,
 * nor one from a topic of its own ("I'm off to teach"), which he may not have picked.
 */
export function otherAnswers(deck: Deck, note: Note): string[] {
  const shown = note.reply?.r.toLowerCase() ?? ''
  return deck.notes.filter((n) => n.lead?.answers === note.id && (!n.topic || n.topic === note.topic) && !shown.includes(n.r.toLowerCase())).map((n) => n.id)
}

export function AlsoAnswers({ note }: { note: Note }) {
  const { deck } = useDeck()
  return <AlsoWorks ids={useMemo(() => deck && otherAnswers(deck, note), [deck, note])} />
}

/** Scene card: other phrases that fit the moment (`note.also`), each with what it means: more bubbles of his, only outlined. */
export function AlsoWorks({ ids, shown }: { ids?: string[] | null; shown?: string }) {
  const notes = useNotes(ids, shown)
  const { face, targetLang } = useFace()
  const t = useT('study').faces
  return notes.map((n, i) => (
    <Bubble key={n.id} by="also" className="flex items-center gap-3 px-3.5 py-2">
      <Art noteId={n.id} className="size-10" />
      <div className="min-w-0 flex-1 text-[15px] leading-snug">
        {i === 0 && <BubbleLabel>{t.alsoWorks}</BubbleLabel>}
        <KhmerBit r={n.r} audio={noteAudio(n, 'say').audio} lang={targetLang} className={`${LINE_44} py-0.5`} />
        <div className="text-muted khmer:text-[17px] khmer:text-fg">{face(n).meaning}</div>
      </div>
    </Bubble>
  ))
}
