import { useEffect, useState } from 'react'

/** A second tap within this long was meant for the button that was there before. */
const DOUBLE_TAP_MS = 400

/**
 * Hook: false for a moment after `key` changes (and after mounting), then true. For screens whose
 * next button sits where the last one was, so a double tap can't also press that one.
 */
export function useSettled(key: unknown): boolean {
  const [settled, setSettled] = useState<{ key: unknown } | null>(null)
  useEffect(() => {
    const timer = setTimeout(() => setSettled({ key }), DOUBLE_TAP_MS)
    return () => clearTimeout(timer)
  }, [key])
  return settled !== null && Object.is(settled.key, key)
}
