import { useEffect, useMemo, useRef } from 'react'

const HOLD_MS = 450
/** A finger that moves further than this is scrolling. */
const MOVE_PX = 10

/**
 * Lifting the finger can still count as a tap, on the row or on whatever opened under the finger
 * (a sheet's backdrop, which would close it at once). Swallow that one click, wherever it lands.
 */
function swallowTap() {
  const swallow = (e: Event) => {
    e.preventDefault()
    e.stopPropagation()
    stop()
  }
  const stop = () => {
    window.removeEventListener('click', swallow, true)
    window.removeEventListener('pointerdown', stop, true)
  }
  window.addEventListener('click', swallow, true)
  window.addEventListener('pointerdown', stop, true) // the next touch is a new one
}

/**
 * Handlers for holding a row down. The tap that would follow is swallowed, and so is the phone's own
 * link menu (Android sends `contextmenu`; iOS needs -webkit-touch-callout: none on the element). A mouse
 * keeps its right click. Everything in the menu is on the phrase's page too, for keyboards.
 */
export function useLongPress(onHold: () => void) {
  const latest = useRef(onHold)
  latest.current = onHold
  const s = useRef({ timer: 0, x: 0, y: 0, touch: false, held: false })
  useEffect(() => () => clearTimeout(s.current.timer), [])
  return useMemo(() => {
    const hold = () => {
      clearTimeout(s.current.timer)
      if (s.current.held) return
      s.current.held = true
      swallowTap()
      latest.current()
    }
    const cancel = () => clearTimeout(s.current.timer)
    return {
      onPointerDown: (e: React.PointerEvent) => {
        cancel()
        s.current = { timer: 0, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse', held: false }
        if (s.current.touch && e.isPrimary) s.current.timer = window.setTimeout(hold, HOLD_MS)
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (Math.hypot(e.clientX - s.current.x, e.clientY - s.current.y) > MOVE_PX) cancel()
      },
      onPointerUp: cancel,
      onPointerCancel: cancel,
      onContextMenu: (e: React.MouseEvent) => {
        if (!s.current.touch) return
        e.preventDefault()
        hold()
      },
    }
  }, [])
}
