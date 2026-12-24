import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { DECK_FILES, isCourseCard, originFor, parseCardId, type Course, type Deck } from '@shared/content'
import { APP_COURSE } from '../../lib/app'
import { getNote } from '../../lib/content'
import { findSentence } from '../../lib/play/mix'

export type Decks = Partial<Record<string, Deck>>

export const courseOfId = (id: string): Course => (isCourseCard(id, 'en') ? 'en' : 'km')

/** The deck a card belongs to (the woman's Khmer Daily has a few phrases of its own). */
export function deckOf(decks: Decks, noteId: string): Deck | undefined {
  const all = Object.values(decks) as Deck[]
  return all.find((d) => getNote(d, noteId)) ?? all.find((d) => d.drill?.prices.some((p) => p.id === noteId) || findSentence(d, noteId))
}

/** Every deck as the server has it now (labels for any learner's cards, whatever this device studies). */
export function useDecks(): Decks {
  const [decks, setDecks] = useState<Decks>({})
  useEffect(() => {
    for (const file of DECK_FILES)
      fetch(`/content/${file}`, { cache: 'no-cache' })
        .then((r) => (r.ok ? (r.json() as Promise<Deck>) : null))
        .then((d) => d && setDecks((x) => ({ ...x, [file]: d })))
        .catch(() => {})
  }, [])
  return decks
}

const KINDS: Record<string, string> = { listen: 'Listen', say: 'Say', reply: 'Reply', scene: 'Scene', turn: 'Your turn' }

/** A card id as the phrase it belongs to: "Listen · nyam bai nov? · Have you eaten yet?", linked to its page in its own app. */
export function CardLabel({ decks, id }: { decks: Decks; id: string }) {
  const { noteId, kind } = parseCardId(id)
  const deck = deckOf(decks, noteId)
  const note = deck && getNote(deck, noteId)
  const course = courseOfId(noteId)
  const side = kind && <span className="mr-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted">{KINDS[kind] ?? kind}</span>
  if (!note) {
    const price = deck?.drill?.prices.find((p) => p.id === noteId)
    const made = deck && !price && findSentence(deck, noteId)
    if (made)
      return (
        <span className="text-muted">
          🧩 <span className="font-semibold text-accent">{made.sentence.r}</span> · {course === 'en' ? <span lang="km">{made.sentence.km}</span> : made.sentence.en} (Mix it up, frame {made.pattern.id})
        </span>
      )
    return (
      <span className="text-muted">
        {side}
        {price ? `🔢 ${price.r} = ${price.display}` : `${noteId}${Object.keys(decks).length ? ' (no longer in the deck)' : ''}`}
      </span>
    )
  }
  // A practice card (decisions/0009) is labelled by what it asks: the reply, the scene, the dialogue.
  const what = kind === 'reply' && note.reply ? `${note.reply.r} · ${note.reply.en} ← ${note.r}` : kind === 'scene' && note.scene ? `🎬 ${note.scene} → ${note.r}` : null
  const inside = (
    <>
      {side}
      {what ? (
        <span className="text-muted">{what}</span>
      ) : (
        <>
          <span className="font-semibold text-accent">{note.r}</span> <span className="text-muted">· {course === 'en' ? <span lang="km">{note.km}</span> : note.en}</span>
        </>
      )}
    </>
  )
  const page = `/phrases/${note.id}`
  // Each app has its own address and only its own phrases (decisions/0007).
  return course === APP_COURSE ? (
    <Link to={page} className="block min-w-0 hover:underline">
      {inside}
    </Link>
  ) : (
    <a href={originFor(course, location.origin) + page} target="_blank" rel="noreferrer" className="block min-w-0 hover:underline">
      {inside}
    </a>
  )
}
