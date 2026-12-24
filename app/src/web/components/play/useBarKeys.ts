import { useEffect, useRef } from 'react'
import type { Action, Answer } from '../ui/ActionBar'
import { isKeyboardControl, isTyping } from '../ui/keys'

/** The keyboard, as on the study screen: Space or Enter for the big button (or the good answer), 1 and 2 for the two answers. */
export function useBarKeys(big: Action | null | undefined, answers?: readonly [Answer, Answer] | null, off = false) {
  const now = useRef({ big, answers, off })
  useEffect(() => {
    now.current = { big, answers, off }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { big, answers, off } = now.current
      if (off || e.metaKey || e.ctrlKey || e.altKey || e.repeat || isTyping(e.target)) return
      if (e.key === ' ' || e.key === 'Enter') {
        if (isKeyboardControl(e.target)) return // the focused button handles it
        e.preventDefault()
        ;(answers ? answers[1] : big)?.run()
      } else if (answers && (e.key === '1' || e.key === '2')) answers[e.key === '1' ? 0 : 1].run()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
