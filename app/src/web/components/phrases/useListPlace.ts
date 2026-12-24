import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { isSheetStep } from '../word/useSheetParam'
import { enterView, phrasebookMemory as memory } from './memory'

/** Below the sticky search bar and above the tab bar. */
function comfortablyVisible(el: Element) {
  const r = el.getBoundingClientRect()
  return r.top >= 180 && r.bottom <= window.innerHeight - 80
}

/**
 * Keeps his place in each view of the phrasebook. Going back to one (or to a search, or to the first
 * page from another tab) puts him where he was; opening one afresh, or typing, starts at the top.
 * `ready`: the lists are on screen. Call it before rendering the list, which reads its row count from memory.
 *
 * Also used by lists outside the phrasebook, under a view name of their own. Those aren't a tab
 * (`tab: false`): only Back returns to the place, a tap on their link starts at the top.
 */
export function useListPlace(view: string, ready: boolean, { tab = true } = {}) {
  const { key, search, state } = useLocation()
  const pop = useNavigationType() === 'POP'
  const last = useRef<{ key: string; view: string } | null>(null)
  if (last.current?.key !== key || last.current.view !== view) {
    const arrived = last.current?.key !== key
    const reopened = tab && last.current === null && (memory.query.trim() !== '' || !search)
    // "Show someone" on top of the list is a step in the history too, but he hasn't left his place.
    enterView(view, arrived && (pop || reopened || isSheetStep(state)))
    last.current = { key, view }
  }

  // A layout effect, so the listener is gone before the next screen scrolls itself to the top (passive
  // effect cleanups can run after that scroll event on a slow phone, recording 0).
  useLayoutEffect(() => {
    const onScroll = () => (memory.scrollY = window.scrollY)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useLayoutEffect(() => {
    if (!ready) return
    window.scrollTo(0, memory.scrollY)
    // ...and if he swiped on to another phrase, its row comes into view.
    const focus = memory.focusId
    memory.focusId = null
    const row = focus ? document.querySelector(`[data-note-id="${CSS.escape(focus)}"]`) : null
    if (row && !comfortablyVisible(row)) row.scrollIntoView({ block: 'center' })
  }, [ready, view, key])
}
