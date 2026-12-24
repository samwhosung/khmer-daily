import type { ReactNode } from 'react'
import { retryDeck, useDeck } from '../lib/content'
import { useT } from '../lib/i18n'
import { Button, Spinner } from './ui/Button'

/**
 * On a phone that has no phrases yet: says so when it couldn't get them, or when they're taking long,
 * with another try. `children` is what the screen shows until then. `also`: a second way out.
 */
export function DeckError({ children, also }: { children?: ReactNode; also?: ReactNode }) {
  const { deck, error, slow } = useDeck()
  const c = useT('common')
  const { slowPhrases } = useT('trust')
  if (deck || (!error && !slow)) return children
  return (
    <div className="flex flex-col items-center gap-4 px-8 py-16 text-center" role={error ? 'alert' : 'status'}>
      {!error && <Spinner className="size-6 text-faint" />}
      <p className="max-w-xs text-[16px] text-muted">{error === 'offline' ? c.deckOffline : error ? c.deckFailed : slowPhrases}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="secondary" onClick={retryDeck}>
          {c.tryAgain}
        </Button>
        {also}
      </div>
    </div>
  )
}
