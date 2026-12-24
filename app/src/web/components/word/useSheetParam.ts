import { useCallback, useEffect, useRef } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'

/** Is this step in the history a sheet opened on top of the screen before it? */
export const isSheetStep = (state: unknown) => (state as { sheet?: boolean } | null)?.sheet === true

/**
 * A sheet that is part of the address (?word=…): opening it is a step in the history, so the phone's Back
 * closes it, and coming back to the page from a link inside it finds it open again.
 */
export function useSheetParam(name: string): [value: string | null, open: (value: string) => void, close: () => void] {
  const [params] = useSearchParams()
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  const value = params.get(name)
  // A second tap on ✕ while the first is still going back would leave the page.
  const closing = useRef(false)
  useEffect(() => {
    closing.current = false
  }, [value])

  const open = useCallback(
    (v: string) => {
      const next = new URLSearchParams(params)
      next.set(name, v)
      navigate(`${pathname}?${next}`, { state: { ...(state as object | null), sheet: true } })
    },
    [navigate, pathname, params, name, state],
  )
  const close = useCallback(() => {
    if (closing.current) return
    closing.current = true
    if (isSheetStep(state)) return void navigate(-1)
    // Opened from a link: there's nothing to go back to.
    const rest = new URLSearchParams(params)
    rest.delete(name)
    navigate({ pathname, search: rest.toString() }, { replace: true, state })
  }, [navigate, pathname, params, name, state])
  return [value, open, close]
}
