import { useEffect, useState } from 'react'
import { SLOW_MS } from '../../lib/content'
import { useT } from '../../lib/i18n'
import { Button, Spinner } from '../ui/Button'

/** False, then true once this has been on screen for `ms`. */
function useAfter(ms: number): boolean {
  const [over, setOver] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setOver(true), ms)
    return () => clearTimeout(timer)
  }, [ms])
  return over
}

/**
 * While a screen's own code is on its way (the first visit only: after that it's on the phone).
 * Nothing at first, since it's usually there at once; then a spinner; then that the connection is slow.
 */
export function Loading() {
  const t = useT('trust')
  const c = useT('common')
  const waiting = useAfter(500)
  const slow = useAfter(SLOW_MS)
  if (!waiting) return null
  return (
    <div role="status" className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-8 text-center">
      <Spinner className="size-6 text-faint" />
      {slow ? (
        <>
          <p className="max-w-xs text-[16px] text-muted">{t.slowPage}</p>
          <Button variant="secondary" onClick={() => location.reload()}>
            {c.tryAgain}
          </Button>
        </>
      ) : (
        <span className="sr-only">{c.loading}</span>
      )}
    </div>
  )
}
