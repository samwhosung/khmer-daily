import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'

/**
 * Back to where he came from (the list, a phrase's page), or `up` on a deep link or a fresh tab.
 * Once per screen: a second quick tap mustn't go back two.
 */
export function useLeave(up: string) {
  const navigate = useNavigate()
  const { key } = useLocation()
  const left = useRef<string | null>(null)
  // Another screen, or this one again (the browser's Forward): it can be left again.
  useEffect(() => {
    left.current = null
  }, [key])
  return () => {
    if (left.current === key) return
    left.current = key
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1)
    else navigate(up, { replace: true })
  }
}
