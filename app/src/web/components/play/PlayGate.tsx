import { useState, type ReactNode } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useT } from '../../lib/i18n'
import { isReady, usePlayData, type PlayData } from '../../lib/play/data'
import type { Game } from '../../lib/play/round'
import { DeckError } from '../DeckError'
import { Button, Spinner } from '../ui/Button'

/**
 * Opens a game once there's enough for a full round. Otherwise (a typed or old link, a deck without
 * what the game needs) it goes home. Waits for the deck, and for Pictures the drawings.
 *
 * A game gets what it's dealt from as it was when it opened: the live data is new after every sync and
 * every minute, which must not deal the round again under him. `live` is for lists that show progress.
 */
export function PlayGate({ game, live, children }: { game: Game; live?: boolean; children: (d: PlayData) => ReactNode }) {
  const now = usePlayData()
  const [opened, setOpened] = useState<PlayData | null>(null)
  if (!now || (game === 'pictures' && !now.clear)) return <Waiting />
  if (!opened) {
    if (!isReady[game](now)) return <Navigate to="/" replace />
    setOpened(now)
  }
  return children(live ? now : (opened ?? now))
}

/** The deck on its way, or why it isn't. */
export function Waiting() {
  const navigate = useNavigate()
  const t = useT('study')
  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-bg px-8 text-center">
      <DeckError also={<Button variant="ghost" onClick={() => navigate('/')}>{t.backToToday}</Button>}>
        <Spinner className="size-6 text-faint" />
      </DeckError>
    </div>
  )
}
