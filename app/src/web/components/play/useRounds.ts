// What Comebacks, Pictures and Mix it up have in common: ten items, each done or missed, then
// another round. How a round is dealt is in lib/play/<game>.ts.
import { useCallback, useEffect, useState } from 'react'
import { useT } from '../../lib/i18n'
import { lately, newSeed, remember, seeded, type Game, type Rng } from '../../lib/play/round'
import type { Action } from '../ui/ActionBar'
import { useLeave } from '../ui/useLeave'

type Deal<T> = (used: readonly string[], rng: Rng) => T[]

/** A round's items, and another one from `again`. `n` counts the rounds: the key of what plays it. */
export function useRounds<T>(game: Game, deal: Deal<T>): { items: T[]; n: number; again: () => void } {
  const dealt = () => deal(lately(game), seeded(newSeed()))
  const [round, setRound] = useState(() => ({ items: dealt(), n: 0 }))
  return { ...round, again: () => setRound({ items: dealt(), n: round.n + 1 }) }
}

/**
 * Where he is in a round. `item` is undefined once all are answered. An item counts as used from the
 * moment it's shown.
 */
export function useProgress<T>(game: Game, items: readonly T[], id: (item: T) => string) {
  const [answers, setAnswers] = useState<boolean[]>([])
  const at = answers.length
  const item = items.at(at)
  const itemId = item && id(item)
  useEffect(() => {
    if (itemId) remember(game, itemId)
  }, [game, itemId])
  return {
    at,
    item,
    right: answers.filter(Boolean).length,
    missed: items.filter((_, i) => answers[i] === false),
    answer: useCallback((right: boolean) => setAnswers((a) => [...a, right]), []),
  }
}

/** What's next at the end of a round: another one, or done. */
export function useEndActions(again: () => void): readonly [Action, Action] {
  const t = useT('play').round
  const c = useT('common')
  return [
    { label: t.again, run: again },
    { label: c.done, run: useLeave('/') },
  ]
}
