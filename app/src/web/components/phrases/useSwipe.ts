import { useEffect, useRef, type RefObject } from 'react'
import { isZoomed } from '../../lib/zoomed'

/** 1 = on to the next phrase (finger moves left), -1 = back to the previous one. */
export type SwipeDir = 1 | -1

/** Movement before the gesture picks an axis. */
const LOCK_PX = 10
/** Horizontal only when clearly sideways (under ~40° from the horizontal). */
const LOCK_RATIO = 1.2
/** A drag commits past this share of the width (at least COMMIT_MIN_PX)... */
const COMMIT_SHARE = 0.22
const COMMIT_MIN_PX = 64
/** ...or as a quick flick. */
const FLICK_PX = 30
const FLICK_SPEED = 0.45 // px/ms

interface SwipeOptions {
  /** Whether there's a phrase that way (if not, the drag only gives a little). */
  can: (dir: SwipeDir) => boolean
  onSwipe: (dir: SwipeDir) => void
  disabled?: boolean
}

/**
 * Horizontal swipes on `area` (pass the element itself, from a callback ref, so the listeners
 * attach whenever it mounts). The element in `target` follows the finger; past a distance
 * (or with a flick) the swipe commits, otherwise it springs back. A gesture that starts
 * vertical is the page scrolling and is left alone. Give the area `touch-action: pan-y` so
 * the browser never pans it sideways. Native listeners, not React's: touches inside sheets
 * (portals) must not count.
 */
export function useSwipe(area: HTMLElement | null, target: RefObject<HTMLElement | null>, options: SwipeOptions) {
  const opts = useRef(options)
  opts.current = options

  useEffect(() => {
    const el = area
    if (!el) return
    let start: { x: number; y: number } | null = null
    let axis: 'x' | 'y' | null = null
    let last = { x: 0, t: 0 }
    let prev = last

    const move = (node: HTMLElement | null, x: number, animate: boolean) => {
      if (!node) return
      node.style.transition = animate ? 'transform 180ms var(--ease-out-soft), opacity 180ms ease-out' : 'none'
      node.style.transform = x ? `translateX(${x}px)` : ''
      node.style.opacity = x ? String(1 - Math.min(0.45, (Math.abs(x) / el.clientWidth) * 0.6)) : ''
    }
    const reset = () => {
      if (axis === 'x') move(target.current, 0, true)
      start = null
      axis = null
    }

    const onStart = (e: TouchEvent) => {
      start = null
      axis = null
      if (opts.current.disabled || e.touches.length !== 1 || isZoomed()) return
      const t = e.touches[0]
      start = { x: t.clientX, y: t.clientY }
      last = prev = { x: t.clientX, t: e.timeStamp }
    }
    const onMove = (e: TouchEvent) => {
      if (!start) return
      if (e.touches.length !== 1 || opts.current.disabled) return reset()
      const t = e.touches[0]
      const dx = t.clientX - start.x
      const dy = t.clientY - start.y
      if (!axis) {
        if (Math.hypot(dx, dy) < LOCK_PX) return
        axis = Math.abs(dx) > Math.abs(dy) * LOCK_RATIO ? 'x' : 'y'
      }
      if (axis !== 'x') return
      if (e.cancelable) e.preventDefault()
      prev = last
      last = { x: t.clientX, t: e.timeStamp }
      move(target.current, opts.current.can(dx < 0 ? 1 : -1) ? dx : dx * 0.25, false)
    }
    const onEnd = () => {
      if (!start || axis !== 'x') return reset()
      const dx = last.x - start.x
      const dir: SwipeDir = dx < 0 ? 1 : -1
      const speed = Math.abs(last.x - prev.x) / Math.max(1, last.t - prev.t)
      const far = Math.abs(dx) > Math.max(COMMIT_MIN_PX, el.clientWidth * COMMIT_SHARE)
      const flick = Math.abs(dx) > FLICK_PX && speed > FLICK_SPEED
      if ((far || flick) && opts.current.can(dir)) {
        const old = target.current
        start = null
        axis = null
        opts.current.onSwipe(dir)
        // The next phrase replaces this one; if anything kept it on screen, put it back.
        requestAnimationFrame(() => old?.isConnected && move(old, 0, false))
      } else reset()
    }

    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd)
    el.addEventListener('touchcancel', reset)
    return () => {
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', reset)
    }
  }, [area, target])
}
