import { useEffect, useRef } from 'react'

/** Brings what has just come up (the answer in a drill) into sight: with big phone text it would be below the screen. */
export function useScrollTo<T extends HTMLElement = HTMLDivElement>(up: boolean) {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (up) ref.current?.scrollIntoView({ block: 'nearest' })
  }, [up])
  return ref
}
