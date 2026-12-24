// Heading out: the sets of phrases for one occasion.
import { dialogueAudio, isDialogue, noteAudio, phrasebookSide, type Deck, type Note, type Pack } from '@shared/content'
import { getNote } from '../content'
import type { DrillSet } from '../drill'
import type { Met } from './met'
import { hasPart } from './part'
import { pickedTopics } from '../topics'

/** A warm-up has at least this many phrases, if the set does: where he has met fewer, the next ones are shown to him first. */
export const WARM_UP = 10

export const findPack = (deck: Deck, id: string | undefined): Pack | undefined => deck.packs?.find((p) => p.id === id)

/** A set's phrases, in the order the evening goes. */
export const packNotes = (deck: Deck, pack: Pack): Note[] => pack.notes.flatMap((id) => getNote(deck, id) ?? [])

/** "12 of 18 met". */
export function packProgress(deck: Deck, pack: Pack, met: Met): { met: number; total: number } {
  const notes = packNotes(deck, pack)
  return { met: notes.filter((n) => met.seen.has(n.id)).length, total: notes.length }
}

/**
 * What Warm up goes through, in the set's order: what he has met, and where that's little, its next phrases too, so that
 * a set helps on the first evening. Hidden phrases stay out, conversations he hasn't met or without a role for him too.
 */
export function warmUpNotes(deck: Deck, pack: Pack, met: Met): Note[] {
  const notes = packNotes(deck, pack).filter((n) => !met.hidden.has(n.id))
  const known = notes.filter((n) => met.notes.has(n.id) && (!isDialogue(n) || hasPart(n)))
  const more = notes.filter((n) => !met.seen.has(n.id) && !isDialogue(n)).slice(0, Math.max(0, WARM_UP - known.length))
  return notes.filter((n) => known.includes(n) || more.includes(n))
}

/** Lines to send are picked and copied, not warmed up. */
export const canWarmUp = (pack: Pack, warm: readonly Note[]): boolean => !pack.send && warm.length > 0

/** What `remember` keeps of a set he has warmed up (beside the lines of a set to send). */
export const warmedUp = (pack: Pack): string => `pack:${pack.id}`

/** What `remember` keeps of the set Today offers on a day. */
export const offeredOn = (day: number, pack: Pack): string => `${day}:${pack.id}`

/**
 * The set Today offers: another one each day, by turns one of his topics' and one of everyone's, out of those he hasn't been
 * through (warmed up on this phone, or every phrase met). `day` counts from his first answer; `offered` is what this phone has
 * shown (offeredOn, the latest last), so that it stays the same all day long and never comes twice in a row while there's another.
 * Never one to send or an 18+ one: Today is what others see over his shoulder.
 */
export function nextSet(deck: Deck, topics: readonly string[] | undefined, met: Met, used: readonly string[], day: number, offered: readonly string[]): Pack | undefined {
  const all = (deck.packs ?? []).filter((p) => !p.send && !p.adult)
  const isOpen = (p: Pack) => {
    const { met: n, total } = packProgress(deck, p, met)
    return n < total && !used.includes(warmedUp(p))
  }
  // One of each topic before a topic's second, in the topics' own order.
  const nth = (p: Pack) => all.filter((x) => x.topic === p.topic).indexOf(p)
  const picked = pickedTopics(deck, topics).map((t) => t.id)
  const his = all
    .filter((p) => p.topic && topics?.includes(p.topic) && isOpen(p))
    .sort((a, b) => nth(a) - nth(b) || picked.indexOf(a.topic!) - picked.indexOf(b.topic!))
  const everyones = all.filter((p) => !p.topic && isOpen(p))
  const last = offered.at(-1)
  const todays = [...his, ...everyones].find((p) => last === offeredOn(day, p))
  if (todays) return todays
  const lists = [his, everyones].filter((x) => x.length)
  const inTurn = lists.flatMap((_, i) => {
    const sets = lists[(day + i) % lists.length]
    const at = Math.floor(day / lists.length) % sets.length
    return [...sets.slice(at), ...sets.slice(0, at)]
  })
  return inTurn.find((p) => !last?.endsWith(`:${p.id}`)) ?? inTurn[0]
}

/**
 * Whose line it is in a warm-up: said to him if he only ever hears it, if he has an answer to it
 * ("How old are you?" is also his to ask, but tonight they ask him), or if the set says so ("Come
 * sit here" at the bar). Anything else he says, and what the set says is his ("Are you ready yet?" on a date).
 */
export const saidToHim = (pack: Pack, n: Note): boolean =>
  !pack.say?.includes(n.id) && (!n.dir.includes('S') || n.practice?.reply !== undefined || !!pack.hear?.includes(n.id))

/**
 * Whether a line said to him shows an answer of his ("You could say"). Not when that is a phrase still
 * to come in this round: he'd read the answer right before being asked for it.
 */
export const showsReply = (pack: Pack, n: Note, later: readonly Note[]): boolean =>
  saidToHim(pack, n) && !!n.reply && n.reply.by !== 'them' && !later.some((l) => l.id === n.reply!.noteId)

/** What its page and its warm-up play, at normal speed: about 30 small clips, saved when he opens it (routes/Pack.tsx). */
export const packSounds = (deck: Deck, pack: Pack): string[] =>
  packNotes(deck, pack).flatMap((n) =>
    isDialogue(n) ? dialogueAudio(n) : [noteAudio(n, phrasebookSide(n)).audio, ...(saidToHim(pack, n) ? [noteAudio(n, 'listen').audio] : [])],
  )

/** The sets that lead on to the number drill, and to which part of it (lib/drill.ts). */
export const PACK_DRILL: Readonly<Record<string, DrillSet>> = { 'market-run': 'prices', money: 'prices', 'phone-call': 'phones', 'phone-at-work': 'phones' }

/** The sets are for learning too, so they're there as soon as the deck has them. */
export const readyPacks = (deck: Deck): boolean => !!deck.packs?.length
