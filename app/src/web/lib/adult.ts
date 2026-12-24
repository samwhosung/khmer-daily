// "Bedroom, nightlife & swearing" (settings.adult): the phrases marked `adult`, in the app or nowhere in it.
import type { StudyEvent } from '@shared/api'
import { isCourseCard, isDialogue, PRACTICE_KINDS, wordKeys, type Deck, type Note } from '@shared/content'
import { APP_COURSE } from './app'
import { eventLog } from './events'
import { session } from './session'
import { fillSettings, settingsStore } from './settings'

const filtered = new WeakMap<Deck, Deck>()

/** The Khmer words in a note: its own and its reply's, or its lines'. Khmer has no spaces between words, so a line says which it's made of (not in an older deck). */
const wordsOf = (n: Note): string[] =>
  isDialogue(n)
    ? n.lines.flatMap((l) => l.words?.map((w) => w.km) ?? l.km.replace(/[?!។]/g, '').split(/\s+/))
    : [...wordKeys(n), ...(n.reply?.words ?? []).map((w) => w.km)]

/** The lexicon's words that only adult phrases use ("condom"). */
export function adultWords(deck: Deck): Set<string> {
  const only = new Set(deck.notes.filter((n) => n.adult).flatMap(wordsOf))
  for (const n of deck.notes) if (!n.adult) for (const w of wordsOf(n)) only.delete(w)
  for (const g of deck.sounds ?? []) for (const w of [...g.examples, ...g.pairs.flatMap((p) => [p.a.km, p.b.km])]) only.delete(w)
  return only
}

/**
 * The deck as if the adult phrases didn't exist: without them, every link to them, the words and
 * themes only they use, their packs and topics, and the practice sentences built from them. The same
 * object each time for the same deck (indexes and replays are cached by it), and the deck itself when
 * there's nothing to hide.
 */
export function withoutAdult(deck: Deck): Deck {
  let out = filtered.get(deck)
  if (out) return out
  const hidden = new Set(deck.notes.filter((n) => n.adult).map((n) => n.id))
  if (!hidden.size && !deck.packs?.some((p) => p.adult)) out = deck
  else {
    const notes = deck.notes.filter((n) => !n.adult).map((n) => unlink(n, hidden))
    const themes = new Set(notes.map((n) => n.theme))
    const emptied = new Set(deck.notes.filter((n) => n.adult && !themes.has(n.theme)).map((n) => n.theme))
    const words = adultWords(deck)
    out = {
      ...deck,
      notes,
      themes: deck.themes.filter((t) => !emptied.has(t.id)),
      ...(deck.topics && { topics: deck.topics.filter((t) => !t.adult) }),
      lexicon: Object.fromEntries(Object.entries(deck.lexicon).filter(([km]) => !words.has(km))),
      ...(deck.packs && {
        packs: deck.packs
          .filter((p) => !p.adult)
          .map((p) => ({ ...p, notes: p.notes.filter((id) => !hidden.has(id)) }))
          .filter((p) => p.notes.length)
          .map((p) => (hidden.has(p.cover) ? { ...p, cover: p.notes[0] } : p)),
      }),
      ...(deck.patterns && {
        patterns: deck.patterns
          .filter((p) => !hidden.has(p.like))
          .map((p) => ({ ...p, items: p.items.filter((i) => !i.words.some((w) => words.has(w.km))) })),
      }),
    }
  }
  filtered.set(deck, out)
  return out
}

/** A note without its links to hidden ones. A reply that is one of them, word for word, goes with its card. */
function unlink(note: Note, hidden: ReadonlySet<string>): Note {
  const gone = (id: string | undefined) => !!id && hidden.has(id)
  const out = { ...note }
  if (gone(out.reply?.noteId)) {
    delete out.reply
    if (out.practice) out.practice = Object.fromEntries(PRACTICE_KINDS.flatMap((k) => (k !== 'reply' && out.practice![k] !== undefined ? [[k, out.practice![k]]] : [])))
  }
  if (out.also?.some(gone)) out.also = out.also.filter((id) => !gone(id))
  if (out.same?.some(gone)) out.same = out.same.filter((id) => !gone(id))
  if (gone(out.lead?.answers)) out.lead = { ...out.lead, answers: undefined }
  if (out.lines?.some((l) => gone(l.noteId))) out.lines = out.lines.map((l) => (gone(l.noteId) ? { ...l, noteId: undefined } : l))
  return out
}

/** Whether these events hold an answer to one of this app's cards: he's not new here. */
export const hasAnswers = (events: readonly StudyEvent[]): boolean => events.some((e) => e.kind === 'review' && isCourseCard(e.cardId, APP_COURSE))

/**
 * Write the switch down the first time its value is known, so it never flips by itself later: on
 * for anyone who already has answers (nothing changes for them), off for a new person. Runs at
 * start, once the log is loaded. A signed-in device without answers waits for its next sync (the
 * account may have some). English Daily has no such phrases, so no switch.
 */
export function settleAdult({ synced = false } = {}): void {
  if (APP_COURSE !== 'km' || settingsStore.get().value.adult !== undefined) return
  const answered = hasAnswers(eventLog.get().events)
  if (answered || synced || session.get().status !== 'signed-in') fillSettings({ adult: answered })
}
