import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import type { Deck } from '@shared/content'
import { useTopics } from '../../lib/content'
import { useT } from '../../lib/i18n'
import { splitPacks } from '../../lib/topics'
import { PackPicture } from '../play/PackPicture'

/** The way to the ready-made sets ("Eating out", "First days") from the phrasebook, there from the first minute. His topics' are named. */
export function SetsRow({ deck }: { deck: Deck }) {
  const t = useT('days')
  const [first, ...rest] = splitPacks(deck, useTopics(deck)).mine
  if (!first) return null
  return (
    <Link to="/packs" className="mt-3 flex min-h-16 items-center gap-3 rounded-card border border-line bg-surface px-3 py-1.5 transition-colors hover:bg-surface-2 active:bg-surface-2">
      <PackPicture pack={first} className="size-12 text-[30px]" />
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold leading-tight">{t.sets}</span>{' '}
        <span className="mt-0.5 line-clamp-2 text-[14px] leading-tight text-muted">{t.andMore([first, ...rest.slice(0, 2)].map((p) => p.title))}</span>
      </span>
      <ChevronRight size={20} aria-hidden className="shrink-0 text-muted" />
    </Link>
  )
}
