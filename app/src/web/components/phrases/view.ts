// What the phrasebook shows, as its address: /phrases (saved, recent, the themes), ?theme=food,
// ?show=tricky, or both; ?theme=food&group=Fruit, one heading of it (the search opens those). In the address, so Back works and other screens can link to it.
import { useLocation, useNavigate } from 'react-router'
import type { Deck } from '@shared/content'

export const SHOWS = ['started', 'known', 'tricky', 'new', 'saved'] as const
export type Show = (typeof SHOWS)[number]

export interface View {
  theme: string | null
  /** One heading of the theme. */
  group: string | null
  show: Show | null
}

export function readView(params: URLSearchParams, deck: Deck | null): View {
  const theme = params.get('theme')
  const group = params.get('group')
  // ?show=learning: the filter's name until December 2026.
  const show = params.get('show') === 'learning' ? 'started' : params.get('show')
  // An old link to a theme that's gone shows all of them, one to a heading that's gone its theme. (While the deck loads, trust the address.)
  const found = deck?.themes.find((t) => t.id === theme)
  return {
    theme: theme && (!deck || found) ? theme : null,
    group: theme && group && (!deck || found?.groups?.includes(group)) ? group : null,
    show: SHOWS.find((s) => s === show) ?? null,
  }
}

export function viewUrl({ theme, group, show }: Partial<View>): string {
  const params = new URLSearchParams({ ...(theme && { theme }), ...(theme && group && { group }), ...(show && { show }) }).toString()
  return params ? `/phrases?${params}` : '/phrases'
}

/** Navigation state of a list opened from the phrasebook's first page: its arrow goes back there. */
export const FROM_HOME = { fromHome: true } as const
const isFromHome = (state: unknown) => (state as { fromHome?: boolean } | null)?.fromHome === true

/**
 * Go to another list. Between lists it replaces the address, so Back is always one step from the first page.
 * To the first page itself: really back, so it's where he left it. From a link (Stats): up to it.
 */
export function useGoToView(from: View): (to: Partial<View>) => void {
  const navigate = useNavigate()
  const { state } = useLocation()
  return (to) => {
    const [here, there, home] = [viewUrl(from), viewUrl(to), viewUrl({})]
    if (there === here) return
    if (there === home && isFromHome(state)) navigate(-1)
    else if (here === home) navigate(there, { state: FROM_HOME })
    else navigate(there, { replace: true, state })
  }
}
