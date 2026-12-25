import type { ReactNode } from 'react'
import type { Rating } from '@shared/api'
import { useT } from '../../lib/i18n'
import { ActionBar, type Action, type Answer } from '../ui/ActionBar'

/**
 * Thumb zone. Before the reveal: one big button that says what it shows. After: "Not yet" and
 * "Got it" (pass/fail is all FSRS needs from a learner; the keys are 1 and 2).
 */
export function RatingBar({
  cardKey,
  revealed,
  ready,
  show,
  onReveal,
  onRate,
  action,
  suggest,
  own,
  children,
}: {
  /** Changes with every card shown, the same one again included. */
  cardKey: number | undefined
  revealed: boolean
  /** False while there's no card yet: the bar keeps its height but offers nothing. */
  ready: boolean
  /** What the big button shows: "Show the meaning" (i18n/cards.ts). */
  show: string
  onReveal: () => void
  onRate: (r: Rating) => void
  /** A card with steps (the your-turn dialogue, a first look) replaces it with its next step. */
  action?: Action | null
  /** The honest answer, marked (and Space's): Not yet after a hint. */
  suggest?: Rating
  /** He answered in his own words: the card's question about them ("Would your answer have worked?"). */
  own?: string
  /** Floats above the bar (the toast). */
  children?: ReactNode
}) {
  const t = useT('study')
  const answer = (rating: 1 | 3, tone: Answer['tone']): Answer => ({ label: own ? t.ratingOwn[rating] : t.rating[rating], run: () => onRate(rating), tone, marked: suggest === rating })
  return (
    <ActionBar
      step={cardKey}
      big={ready ? (action ?? { label: show, run: onReveal }) : null}
      answers={ready && revealed ? [answer(1, 'again'), answer(3, 'good')] : null}
      answersLabel={own ?? t.bar.didYouGetIt}
    >
      {children}
    </ActionBar>
  )
}
