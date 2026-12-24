import { useEffect, useRef } from 'react'

/** The phone's Back closes a step inside a page (`open`) and not the page. `close` returns true when that led to another such step. */
export function usePhoneBack(open: boolean, close: () => boolean | void) {
  const latest = useRef(close)
  useEffect(() => void (latest.current = close))
  useEffect(() => {
    if (!open) return
    let popped = false
    const pop = () => {
      if (latest.current() === true) history.pushState(history.state, '')
      else popped = true
    }
    history.pushState(history.state, '')
    addEventListener('popstate', pop)
    return () => {
      removeEventListener('popstate', pop)
      if (!popped) history.back() // closed by a tap: its entry goes too
    }
  }, [open])
}
