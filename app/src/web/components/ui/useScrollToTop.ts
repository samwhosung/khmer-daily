import { useLayoutEffect } from 'react'

/** Start a screen at the top. The window scroll otherwise carries over between routes. */
export function useScrollToTop(key?: unknown) {
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [key])
}
