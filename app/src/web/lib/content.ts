// Deck loading + lookups (the phrasebook's search is lib/search.ts).
import { useEffect, useSyncExternalStore } from 'react'
import { deckFile, isDialogue, wordKeys, type Deck, type Note } from '@shared/content'
import { withoutAdult } from './adult'
import { planDeck } from './plan'
import { APP_COURSE } from './app'
import { dropOldRecordings } from './audio'
import { artFor, startArt } from './art'
import { contentFile } from './contentFile'
import { dayStart } from './day'
import { eventLog, loadEvents } from './events'
import { firstRunDue, firstRunOpen } from './intro'
import { loadSettings, settingsStore } from './settings'
import { metSoFar, topicsBefore } from './soFar'
import { createStore, useStore } from './store'
import { trouble } from './trouble'

/** Exported for tests; the app reads it through useDeck. */
export const deckStore = createStore<{ deck: Deck | null; error: string | null; slow?: boolean; missed?: boolean }>({ deck: null, error: null })

// One app, one course, one deck (decisions/0007). Each app has its own address, so its own
// IndexedDB: the offline copy is always 'current'. A woman's Khmer Daily has its own deck file.
const learner = () => settingsStore.get().value.learner ?? 'man'
const file = contentFile<Deck>(() => deckFile(APP_COURSE, learner()), 'current')

let started = false
/** Back in the app after this long: ask whether the deck changed (a 304 when it hasn't). */
const RESUME_CHECK_MS = 60_000
let checkedAt = 0

/** This long without phrases (or a screen's code): say that it's the connection. */
export const SLOW_MS = 8000
/** No piece of the deck for this long: the download is stuck, not just slow. */
const STUCK_MS = 4000
let slowTimer: ReturnType<typeof setTimeout> | undefined
/** When the last piece of the deck came in. */
let bytesAt = 0
let download = new AbortController()

/** In SLOW_MS, if there are still no phrases and no reason why, say so (DeckError). */
function watchSlow() {
  clearTimeout(slowTimer)
  slowTimer = setTimeout(() => {
    const { deck, error } = deckStore.get()
    if (deck || error) return
    trouble('deck', `The phrases took longer than ${SLOW_MS / 1000} seconds`)
    deckStore.set({ deck, error, slow: true })
  }, SLOW_MS)
}

/**
 * The drawings, after the phrases. A new person's first phrase goes before them too: its screen starts them
 * when it has played (FirstRun, LevelCheck), and closing the first run does. It's on Today, with the
 * quick check as a part of it; a friend's link to a phrase has its drawing at once.
 */
function drawingsLast() {
  const inFirstRun = firstRunDue() && ['/', '/level-check'].includes(globalThis.location?.pathname)
  if (deckStore.get().deck && !inFirstRun) startArt()
}

/** Show the cached deck immediately, then swap in a newer one from the network. */
async function loadDeck() {
  checkedAt = Date.now()
  const { signal } = download
  if (!deckStore.get().deck) watchSlow()
  if (deckStore.get().missed) deckStore.set({ deck: deckStore.get().deck, error: null })
  // The settings say whose deck it is, and the answers belong to its order (useDeck): with both here it's worked out once.
  await Promise.allSettled([loadSettings(), loadEvents()])
  const show = (deck: Deck) => {
    artFor(deck) // first, so that no phrase of hers ever stands beside his drawing
    const before = deckStore.get().deck
    if (deck.version !== before?.version) deckStore.set({ deck, error: null })
    if (before && deck.version !== before.version) void dropOldRecordings(deck).catch(() => {})
    drawingsLast()
  }
  if (!deckStore.get().deck) {
    const cached = await file.stored()
    if (cached) show(cached)
  }
  try {
    await file.refresh(show, { signal, onBytes: deckStore.get().deck ? undefined : () => (bytesAt = Date.now()) })
  } catch (e) {
    if (signal.aborted) return
    const offline = typeof navigator !== 'undefined' && !navigator.onLine
    if (!offline) trouble('deck', e)
    const { deck } = deckStore.get()
    // Changed to baat or jaa without a connection: the deck on screen isn't his yet.
    if (deck && (deck.learner ?? 'man') === learner()) return
    window.addEventListener('online', loadAgain, { once: true })
    if (deck) return deckStore.set({ deck, error: null, missed: true })
    deckStore.set({ deck: null, error: offline ? 'offline' : 'failed' })
  }
}

/** One function, so waiting for a connection twice still loads once. */
const loadAgain = () => void loadDeck()

/**
 * "Try again" on a screen that couldn't get the phrases (components/DeckError): loading once more. A
 * download that is stuck is dropped for a new one; one that is only slow goes on, since starting
 * over would throw away what has come in.
 */
export function retryDeck(): void {
  const { error, slow } = deckStore.get()
  deckStore.set({ deck: null, error: null })
  if (slow && !error && Date.now() - bytesAt < STUCK_MS) return watchSlow()
  download.abort()
  download = new AbortController()
  void loadDeck()
}

/**
 * Load the deck, and again whenever the app comes back to the foreground: an installed app can
 * stay open for days. A swap mid-session is safe: the card on screen is frozen, like with a
 * background sync.
 */
export function startDeck() {
  if (started) return
  started = true
  void loadDeck()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - checkedAt > RESUME_CHECK_MS) void loadDeck()
  })
  // "I'm a woman" (or a man after all), here or on another device: the other deck. The one on screen stays until it's there.
  let was = learner()
  void loadSettings().then(() => {
    was = learner()
    settingsStore.subscribe(() => {
      if (learner() === was) return
      was = learner()
      // Still getting the other one? It's no use now, and hers would have to share the connection with it.
      download.abort()
      download = new AbortController()
      void loadDeck()
    })
  })
  firstRunOpen.subscribe(drawingsLast)
  // Older builds' service worker kept its own stale copy of the deck here.
  if ('caches' in window) void caches.delete('kd-content').catch(() => {})
}

type DeckState = { deck: Deck | null; error: 'offline' | 'failed' | null; /** Still coming, after SLOW_MS. */ slow?: boolean; /** After baat or jaa: the other deck couldn't be loaded, this is still the one from before. */ missed?: boolean }

/** Hook: the whole deck as built, adult phrases included, whatever his settings say. For the admin page and the recorders only. */
export function useFullDeck(): DeckState {
  useEffect(startDeck, [])
  return useStore(deckStore) as DeckState
}

const showsAdult = () => settingsStore.get().value.adult === true
const chosenTopics = () => settingsStore.get().value.topics
const met = () => metSoFar(eventLog.get().events, Date.now(), settingsStore.get().value)

const before = new WeakMap<Deck, { from: ReadonlySet<string>; topics: string[] | undefined }>()

/**
 * What he needs it for: the topics he picked, or for someone from before there were any, those he was already in.
 * Undefined: neither.
 */
function topicsIn(deck: Deck): readonly string[] | undefined {
  const picked = chosenTopics()
  if (picked) return picked
  const from = met() // the same until tomorrow
  let known = before.get(deck)
  if (known?.from !== from) before.set(deck, (known = { from, topics: topicsBefore(deck, eventLog.get().events, dayStart(Date.now(), settingsStore.get().value)) }))
  return known.topics
}

/** Hook: his topics in this deck (topicsIn). For what may stand in front; what's left out follows what he picked himself (lib/topics.ts). */
export function useTopics(deck: Deck | null): readonly string[] | undefined {
  return useSyncExternalStore(subscribeBoth, () => (deck ? topicsIn(deck) : undefined))
}

const subscribeBoth = (changed: () => void) => {
  const [a, b] = [settingsStore.subscribe(changed), eventLog.subscribe(changed)]
  return () => (a(), b())
}

const chosenLevel = () => settingsStore.get().value.levels?.[APP_COURSE] ?? 0

/**
 * Hook: this app's deck (null while loading); kept fresh by startDeck. `error` is 'offline'
 * (nothing downloaded yet) or 'failed'. With the 18+ switch off, those phrases aren't in
 * it at all, and it is in the order his topics give it (lib/plan.ts), so no screen, queue or count
 * needs to know about either. That order counts what he has met until today (lib/soFar.ts).
 */
export function useDeck(): DeckState {
  const { deck, error, slow, missed } = useFullDeck()
  const adult = useSyncExternalStore(settingsStore.subscribe, showsAdult)
  const shown = deck && (adult ? deck : withoutAdult(deck))
  const topics = useSyncExternalStore(subscribeBoth, () => shown && topicsIn(shown))
  const level = useSyncExternalStore(settingsStore.subscribe, chosenLevel)
  const soFar = useSyncExternalStore(subscribeBoth, met)
  return { deck: shown && planDeck(shown, topics ?? undefined, level, soFar), error, slow, missed }
}

/** How many of the phrases the switch is hiding match (0 while it's on): "3 adult phrases hidden". */
export function countHidden(match: (n: Note) => boolean): number {
  const { deck } = deckStore.get()
  return deck && !showsAdult() ? deck.notes.filter((n) => n.adult && match(n)).length : 0
}

// ---------------------------------------------------------------- indexes

interface DeckIndex {
  byId: Map<string, Note>
  byWord: Map<string, Note[]>
  /** In study order (dialogues in their place). */
  sorted: Note[]
  order?: string[]
}

const indexes = new WeakMap<Deck, DeckIndex>()

function index(deck: Deck): DeckIndex {
  let ix = indexes.get(deck)
  if (ix) return ix
  const byWord = new Map<string, Note[]>()
  const add = (km: string, n: Note) => {
    const list = byWord.get(km)
    if (!list) byWord.set(km, [n])
    else if (list[list.length - 1] !== n) list.push(n)
  }
  const sorted = [...deck.notes].sort((a, b) => a.pos - b.pos)
  for (const n of sorted) {
    if (isDialogue(n)) continue // no word breakdown; its words are taught by phrases
    wordKeys(n).forEach((w) => add(w, n))
  }
  ix = { byId: new Map(deck.notes.map((n) => [n.id, n])), byWord, sorted }
  indexes.set(deck, ix)
  return ix
}

/** Every note id in study order (dialogues in their place). */
export function studyOrder(deck: Deck): string[] {
  const ix = index(deck)
  return (ix.order ??= ix.sorted.map((n) => n.id))
}

/** The deck's notes in study order; with a theme, only its own. */
export function notesInOrder(deck: Deck, theme?: string | null): Note[] {
  const { sorted } = index(deck)
  return theme ? sorted.filter((n) => n.theme === theme) : sorted
}

export function getNote(deck: Deck, id: string): Note | undefined {
  return index(deck).byId.get(id)
}

/** Notes with this word (a lexicon key), for the word sheet. */
export function notesWithWord(deck: Deck, km: string): Note[] {
  return index(deck).byWord.get(km) ?? []
}
