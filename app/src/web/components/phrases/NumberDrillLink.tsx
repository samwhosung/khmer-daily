import { Link } from 'react-router'
import { ChevronRight, Ear } from 'lucide-react'
import type { Deck } from '@shared/content'
import { drillSets, type DrillSet } from '../../lib/drill'
import { useT } from '../../lib/i18n'

/** The theme of numbers and prices, in both decks. */
export const NUMBERS = 'numbers'

/** On top of the numbers theme: the number drill, for whoever looks for it among the numbers and not on Today. In a set of phrases (`set`): the part of it that belongs there. */
export function NumberDrillLink({ deck, set }: { deck: Deck; set?: DrillSet }) {
  const t = useT('rest').drill
  const sets = drillSets(deck)
  const to = set ?? sets[0]
  if (!to || !sets.includes(to)) return null
  return (
    <Link to={`/drill/${to}`} className="mb-1 mt-2 flex min-h-14 items-center gap-3 rounded-card bg-accent-soft px-4 py-2.5 transition-[filter] hover:brightness-105">
      <Ear size={20} aria-hidden className="shrink-0 text-accent" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{(set ? set !== 'prices' : sets.length > 1) ? t.numbers : t.prices}</span>
        <span className="block text-[13px] text-muted">{t.sub}</span>
      </span>
      <ChevronRight size={18} aria-hidden className="shrink-0 text-muted" />
    </Link>
  )
}
