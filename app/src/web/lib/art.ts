// The drawings (decisions/0011): one small picture per phrase, each app its own file. Loaded after the
// deck and kept in IndexedDB beside it, so they work offline and never hold the app up.
// A woman's deck has some of its own (deck/art/KIT.md 9), in a second file laid over the first.
import { ART_FILE_WOMAN, artFile, type ArtFile, type Deck } from '@shared/content'
import { APP_COURSE } from './app'
import { contentFile } from './contentFile'
import { createStore, useStore } from './store'

/** `settled`: they're here, or there are none to be had now. */
const store = createStore<{ art: ArtFile | null; clear: ReadonlySet<string>; settled: boolean }>({ art: null, clear: new Set(), settled: false })

const layer = (name: string, key: 'art' | 'art-woman') => ({
  file: contentFile<ArtFile>(name, key),
  art: null as ArtFile | null,
  /** Being read or asked for just now. */
  busy: undefined as Promise<void> | undefined,
})
type Layer = ReturnType<typeof layer>
const everyones = layer(artFile(APP_COURSE), 'art')
const hers = layer(ART_FILE_WOMAN, 'art-woman')

/** The deck on screen is a woman's. */
let woman = false
const wanted = () => (woman ? [everyones, hers] : [everyones])

/** His and everyone's drawings with hers over them (exported for tests). */
export const forWoman = (art: ArtFile, hers: ArtFile): ArtFile => ({
  version: `${art.version}+${hers.version}`,
  svg: { ...art.svg, ...hers.svg },
  // Whether a drawing says its phrase without words was asked about his: hers has its own list.
  clear: [...art.clear.filter((id) => !hers.svg[id]), ...hers.clear],
})

/** Until both files are here a woman gets no drawing at all: in some of the others the learner is the man. */
function show() {
  const art = everyones.art && woman ? hers.art && forWoman(everyones.art, hers.art) : everyones.art
  store.set({ art, clear: new Set(art?.clear), settled: !!art })
}

/** Back in the app after this long: ask whether the drawings changed (a 304 when they haven't). */
const RECHECK_MS = 10 * 60_000
/** No drawings at all yet (the connection dropped on a first visit): ask again after this long. */
const RETRY_MS = 30_000
let started = false
let checkedAt = 0
let retry: ReturnType<typeof setTimeout> | undefined

async function load(l: Layer) {
  const take = (art: ArtFile) => {
    if (art.version === l.art?.version) return
    l.art = art
    show()
  }
  try {
    if (!l.art) {
      const cached = await l.file.stored()
      if (cached) take(cached)
    }
    await l.file.refresh(take)
  } catch {
    // Offline, or a server without drawings yet: phrases show without a picture.
  }
}

async function refresh() {
  checkedAt = Date.now()
  clearTimeout(retry)
  await Promise.all(wanted().map((l) => (l.busy ??= load(l).finally(() => (l.busy = undefined)))))
  if (wanted().some((l) => !l.art)) {
    clearTimeout(retry)
    retry = setTimeout(() => void refresh(), RETRY_MS)
  }
  if (!store.get().settled) store.set({ ...store.get(), settled: true })
}

/** Whose deck is about to be on screen (lib/content.ts): the drawings change with it. */
export function artFor({ learner }: Deck) {
  if (woman === (learner === 'woman')) return
  woman = !woman
  show()
  if (started) void refresh()
}

/**
 * Called by lib/content.ts once the deck is up, so the first card already has its drawing. In someone's
 * first run only once his first phrase has been heard: half a megabyte, and the sound would wait behind it.
 */
export function startArt() {
  if (started) return
  started = true
  void refresh()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - checkedAt > RECHECK_MS) void refresh()
  })
}

/** Hook: a phrase's drawing (what goes inside the <svg>), or undefined while loading or if it has none. */
export function useArt(noteId: string): { svg?: string } {
  return { svg: useStore(store).art?.svg[noteId] }
}

/** Hook: every drawing, by note id. */
export const useDrawings = (): Record<string, string> => useStore(store).art?.svg ?? NONE
const NONE = {}

/** A phrase's drawing right now, outside a component. */
export const drawingOf = (noteId: string): string | undefined => store.get().art?.svg[noteId]

/** Hook: the drawings are here, or won't come now: what is less urgent may load. */
export const useDrawingsSettled = (): boolean => useStore(store).settled

/** Hook: the phrases whose drawing works without words, or null while the drawings are loading. */
export function useClearDrawings(): ReadonlySet<string> | null {
  const { clear, settled } = useStore(store)
  return settled ? clear : null
}
