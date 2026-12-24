import { useEffect, useRef } from 'react'

/** For the heading (or the first words) of something new on the screen (with `tabIndex={-1}` and `outline-none`): it takes the focus as it comes up, so a screen reader reads on from there. */
export function useFocusFirst<E extends HTMLElement = HTMLHeadingElement>() {
  const heading = useRef<E>(null)
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  return heading
}
