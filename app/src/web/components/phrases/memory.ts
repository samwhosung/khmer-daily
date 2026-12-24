/**
 * Phrasebook state that outlives the screen, so search and scroll position are still there when he
 * comes back from a phrase (or another tab). Lives for the app session only. Which theme and filter
 * is on lives in the address (view.ts).
 */
export const PAGE = 60

interface Place {
  /** Rows mounted so far; restored so the scroll position exists again. */
  count: number
  scrollY: number
}

export const phrasebookMemory = {
  query: '',
  /** The step in the history where he left a search for a list on this same screen: Back brings the search back. */
  searched: null as { key: string; query: string } | null,
  /** The view on screen (or last on screen), and where he was in it. */
  view: '',
  count: PAGE,
  scrollY: 0,
  /** Where he was in the views before it: Back from a theme lands on the same tile. */
  places: new Map<string, Place>(),
  /** Note ids of the list as last shown: the order a phrase page opened from it swipes through. */
  list: null as string[] | null,
  /** The phrase he swiped to last: the list brings it into view when he comes back. */
  focusId: null as string | null,
}

/** Another view comes on screen: at the place he left it (`back`), or from the top. */
export function enterView(view: string, back: boolean) {
  const m = phrasebookMemory
  if (view === m.view) {
    if (!back) Object.assign(m, { count: PAGE, scrollY: 0 })
    return
  }
  m.places.set(m.view, { count: m.count, scrollY: m.scrollY })
  Object.assign(m, { count: PAGE, scrollY: 0 }, back ? m.places.get(view) : undefined, { view })
}

/** Navigation state of a phrase page opened from the list: swipe through the list, not the whole deck. */
export const FROM_LIST = { fromList: true } as const
export const isFromList = (state: unknown) => (state as { fromList?: boolean } | null)?.fromList === true
