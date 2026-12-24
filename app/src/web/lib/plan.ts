// "What do you want Khmer for?" (settings.topics, decisions/0017): the deck in the order that fits the
// topics he picked. Nothing is taken out: the phrases of the other topics come last, and the phrasebook
// has all of them. The order is worked out here, from the deck, so any mix of topics has one.
import { cardId, isDialogue, levelSkips, practicePrereqs, PRACTICE_KINDS, type Deck, type Dialogue, type Note } from '@shared/content'

/**
 * The first phrases are everyone's: hello, thank you. After that, one of everyone's and one of his topics' by turns,
 * each topic in turn: he said what he needs it for, and has to notice on the first day.
 */
const HEAD = 4
/** A conversation waits until the phrases teaching this share of its words are in, and some phrases more (as in deck/build.py). */
const TALK_KNOWN = 0.8
const TALK_MARGIN = 12
/** The tiny conversations of the first weeks (band 1) come sooner. */
const TINY_MARGIN = 6
/** Never two conversations closer than this many phrases. */
const TALK_GAP = 6

/** The words of a phrase, or of a conversation. */
const wordsOf = (n: Note): string[] => [...new Set(isDialogue(n) ? n.lines.flatMap((l) => l.words?.map((w) => w.km) ?? []) : n.words.length ? n.words.map((w) => w.km) : [n.km.replace(/[?!.,។]/g, '')])]

interface Mixed {
  /** What his level leaves out, of any topic. */
  known: Note[]
  /** Everyone's phrases and his topics', mixed. */
  sooner: Note[]
  /** The other topics' phrases. */
  later: Note[]
}

/**
 * What his level leaves out goes in front, so that only the phrases still to come are shared out. The ones he has met
 * keep their places, but take nobody's turn: else whoever learned his topic's first forty early would get twenty of
 * everyone's in a row, and whoever adds a topic later nothing but that for weeks. Whose turn it is follows from the
 * last one he met: at one new phrase a day the topics come every other day.
 */
function mix(deck: Deck, topics: ReadonlySet<string>, level: number, met: ReadonlySet<string>): Mixed {
  const all = deck.notes.filter((n) => !isDialogue(n)).sort((a, b) => a.pos - b.pos)
  const byId = new Map(all.map((n) => [n.id, n]))
  const known = all.filter((n) => levelSkips(deck, n, level))
  const phrases = all.filter((n) => !levelSkips(deck, n, level))
  const everyone = phrases.filter((n) => !n.topic)
  const lanes = deck.topics!.filter((t) => topics.has(t.id)).map(({ id, first = [] }) => {
    const own = phrases.filter((n) => n.topic === id)
    // It may start with phrases for everyone that this part of life needs early ("Cash or QR?" for a driver).
    const start = first.flatMap((x) => phrases.find((n) => n.id === x && (!n.topic || n.topic === id)) ?? [])
    return [...start, ...own.filter((n) => !start.includes(n))]
  })
  const laneOf = new Map(lanes.flatMap((lane, i) => lane.map((n) => [n.id, i] as const)))
  const sooner: Note[] = []
  const lastMet = [...met].reverse()
  /** The last one was everyone's, so the next is his topics'. */
  let hisTurn = lastMet.length > 0 && !laneOf.has(lastMet.find((id) => byId.has(id)) ?? '')
  const placed = new Set(known.map((n) => n.id))
  const from = known.length ? 0 : HEAD + 1
  const place = (n: Note) => {
    if (placed.has(n.id)) return
    placed.add(n.id)
    const before = n.after ? byId.get(n.after) : undefined
    if (before && !met.has(n.id)) place(before)
    sooner.push(n)
    if (!met.has(n.id)) hisTurn = !laneOf.has(n.id)
  }
  let turn = ((laneOf.get(lastMet.find((id) => laneOf.has(id)) ?? '') ?? -1) + 1) % Math.max(1, lanes.length)
  const nextOfTopics = (): Note | undefined => {
    for (let i = 0; i < lanes.length; i++) {
      const lane = lanes[(turn + i) % lanes.length]
      while (lane.length && placed.has(lane[0].id)) lane.shift()
      if (!lane.length) continue
      const next = lane.shift()!
      turn = (turn + i + (met.has(next.id) ? 0 : 1)) % lanes.length
      return next
    }
  }
  const nextOfEveryone = (): Note | undefined => {
    while (everyone.length && placed.has(everyone[0].id)) everyone.shift()
    return everyone.shift()
  }
  for (;;) {
    const his = sooner.length >= from && hisTurn
    const next = his ? (nextOfTopics() ?? nextOfEveryone()) : (nextOfEveryone() ?? nextOfTopics())
    if (!next) break
    place(next)
  }
  return { known, sooner, later: all.filter((n) => !placed.has(n.id)) }
}

/** Where a band begins in this order: from here on, half of the next 20 phrases are that hard or harder. */
function bandStart(phrases: Note[], band: number): number {
  const hard = phrases.map((n) => Number(n.band >= band))
  let ahead = hard.slice(0, 20).reduce((sum, x) => sum + x, 0)
  for (let i = 0; i < hard.length; i++) {
    if (hard[i] && ahead >= 10) return i
    ahead += (hard[i + 20] ?? 0) - hard[i]
  }
  return phrases.length
}

/**
 * The conversations in their places among the phrases, each once most of its words have been taught (a word that no
 * phrase of this order teaches stays unknown) and its band has begun. Those whose words all come from `before` (what
 * his level leaves out) are spread over the first phrases, or a day would be nothing but conversations. So are new ones
 * among phrases he has long met: between two that he hasn't heard there are always TALK_GAP phrases he hasn't met,
 * counted from the last one he heard (`met` is in the order he met them).
 */
function withTalks(before: Note[], phrases: Note[], talks: Dialogue[], met: ReadonlySet<string>): Note[] {
  const taughtAt = new Map<string, number>(before.flatMap(wordsOf).map((w) => [w, -1]))
  phrases.forEach((n, i) => wordsOf(n).forEach((w) => taughtAt.has(w) || taughtAt.set(w, i)))
  const starts = [0, 0, 0, 3, 4, 5].map((band) => (band ? bandStart(phrases, band) : 0))
  const slots = talks
    .map((talk) => {
      const words = wordsOf(talk)
      const known = words.flatMap((w) => taughtAt.get(w) ?? []).sort((a, b) => a - b)
      const last = known.length ? known[Math.min(Math.ceil(TALK_KNOWN * words.length), known.length) - 1] : phrases.length
      const margin = talk.band === 1 ? TINY_MARGIN : TALK_MARGIN
      return { talk, at: last < 0 ? 0 : Math.min(Math.max(last + 1 + margin, starts[talk.band] ?? 0), phrases.length) }
    })
    .sort((a, b) => a.at - b.at || a.talk.pos - b.talk.pos)
  /** How many phrases he hasn't met stand before each place. */
  const fresh = [0]
  phrases.forEach((n, i) => fresh.push(fresh[i] + Number(!met.has(n.id))))
  const heard = new Set(talks.filter((t) => met.has(t.id)).map((t) => t.id))
  /** So many of them must stand before the next conversation. */
  let due = TALK_GAP - [...met].reverse().findIndex((id) => heard.has(id))
  if (!heard.size) due = TALK_GAP - (phrases.length - fresh[phrases.length])
  const out: Note[] = []
  let from = 0
  for (const s of slots) {
    let at = Math.max(s.at, from)
    if (!heard.has(s.talk.id)) {
      while (at < phrases.length && fresh[at] < due) at++
      due = fresh[at] + TALK_GAP
    }
    out.push(...phrases.slice(from, at), s.talk)
    from = at
  }
  return [...out, ...phrases.slice(from)]
}

/** Practice cards come right after the last card they build on, as the build orders them. */
function withPracticeOrder(notes: Note[], sayDelay: number): Note[] {
  const byId = new Map(notes.map((n) => [n.id, n]))
  const orders = new Map(notes.flatMap((n) => [[cardId(n.id, 'listen'), n.pos] as const, [cardId(n.id, 'say'), n.dir.includes('L') ? n.pos + sayDelay + 0.5 : n.pos] as const]))
  return notes.map((n) => {
    if (!n.practice) return n
    const practice = { ...n.practice }
    PRACTICE_KINDS.forEach((kind, i) => {
      if (practice[kind] !== undefined) practice[kind] = Math.max(...practicePrereqs(n, kind, (id) => byId.get(id)).map((id) => orders.get(id) ?? n.pos)) + (i + 1) / 10
    })
    return { ...n, practice }
  })
}

const NOTHING: ReadonlySet<string> = new Set()
/** By level and topics, the latest order only: it changes from day to day with what he has met. */
const planned = new WeakMap<Deck, Map<string, { met: ReadonlySet<string>; deck: Deck }>>()

/**
 * The deck in his order. `topics` undefined: he was never asked, and there's none he was in before they existed
 * (lib/soFar.ts), so the deck stays as built. Unless he picks a starting level: with only the phrases after it left,
 * the built order is conversations in a row and phrases of every topic, so he gets the order of someone without a topic.
 * `met`: what he had met when today began, first met first; the same all day, so his order doesn't move under him.
 * The same object each time for the same deck, topics and `met`: indexes and replays are cached by it.
 */
export function planDeck(deck: Deck, topics: readonly string[] | undefined, level = 0, met = NOTHING): Deck {
  if (!deck.topics?.length || (!topics && !level)) return deck
  const on = new Set(deck.topics.map((t) => t.id).filter((id) => topics?.includes(id)))
  const key = [level, ...[...on].sort()].join(' ')
  let plans = planned.get(deck)
  if (!plans) planned.set(deck, (plans = new Map()))
  const last = plans.get(key)
  let out = last?.met === met ? last.deck : undefined
  if (!out) {
    const { known, sooner, later } = mix(deck, on, level, met)
    const talks = deck.notes.filter(isDialogue)
    const wanted = (n: Note) => !n.topic || on.has(n.topic)
    const knownTalks = talks.filter((t) => levelSkips(deck, t, level))
    const toCome = talks.filter((t) => !knownTalks.includes(t))
    const order = [
      ...[...known, ...knownTalks].sort((a, b) => a.pos - b.pos),
      ...withTalks(known.filter(wanted), sooner, toCome.filter(wanted), met),
      ...withTalks([...known, ...sooner], later, toCome.filter((t) => !wanted(t)), NOTHING),
    ]
    const notes = order.map((n, pos) => ({ ...n, pos }))
    out = { ...deck, notes: withPracticeOrder(notes, deck.sayDelay) }
    plans.set(key, { met, deck: out })
  }
  return out
}
