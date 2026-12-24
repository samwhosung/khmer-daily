// What everything that opens over the app has in common: sheets, "Show someone", the first run.
import { useEffect, useRef, useState, type RefObject } from 'react'

/** How many are open: a sheet that closes over another one doesn't free the page under both. */
let layers = 0

/** The app under it is out of reach for the Tab key and screen readers, and so is what was open before `panel`. (Its own scrolling stops in app.css.) Returns the way back. */
function coverApp(panel?: Element | null): () => void {
  const app = document.getElementById('root')
  if (layers++ === 0) app?.setAttribute('inert', '')
  const open = [...document.querySelectorAll('[role=dialog][aria-modal]:not([inert])')]
  // Only what lies under it: of two that open at once, the upper one has to stay in reach.
  const under = panel ? open.slice(0, open.findIndex((d) => d.contains(panel))) : []
  for (const d of under) d.setAttribute('inert', '')
  return () => {
    for (const d of under) d.removeAttribute('inert')
    if (--layers === 0) app?.removeAttribute('inert')
  }
}

export function useCoverApp(on = true): void {
  useEffect(() => (on ? coverApp() : undefined), [on])
}

/**
 * The phone's Back button closes what's open instead of leaving the screen. CloseWatcher (Chrome on
 * Android since 126) does that without a step in the history, which every link and every sheet that
 * opens another would have to clean up. A browser that hasn't got it does what it always did.
 *
 * On a computer it also hears Escape. Whoever handles that key first calls preventDefault, or one
 * press would close two things.
 */
export function useBackCloses(open: boolean, close: () => void): void {
  const latest = useRef(close)
  latest.current = close
  // A watcher works once: what's still open after that (a step further back) needs another.
  const [used, setUsed] = useState(0)
  useEffect(() => {
    if (!open || typeof CloseWatcher === 'undefined') return
    const watcher = new CloseWatcher()
    watcher.onclose = () => {
      latest.current()
      setUsed((n) => n + 1)
    }
    return () => watcher.destroy()
  }, [open, used])
}

/**
 * For a sheet or a full screen on top of the app: Escape and Back close it, the app behind it is out of
 * reach, and the focus moves into it. Keyboard users (the opener shows a focus ring) are back on the
 * opener after; a tap isn't, so a tapped ⋯ button can't catch the Space that reveals a card.
 */
export function useModal(panel: RefObject<HTMLElement | null>, open: boolean, close: () => void): void {
  useBackCloses(open, close)
  useEffect(() => {
    if (!open) return
    const active = document.activeElement
    const opener = active instanceof HTMLElement && active.matches(':focus-visible') ? active : null
    const uncover = coverApp(panel.current)
    if (!panel.current?.contains(active)) panel.current?.focus({ preventScroll: true })
    return () => {
      uncover() // first: nothing in there can take the focus before
      opener?.focus({ preventScroll: true })
    }
  }, [panel, open])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      // Only the one on top: a question can open over another sheet.
      if (e.key !== 'Escape' || !panel.current || ![...document.querySelectorAll('[role=dialog][aria-modal]')].at(-1)?.contains(panel.current)) return
      e.preventDefault()
      close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panel, open, close])
}
