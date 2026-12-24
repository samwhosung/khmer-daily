import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { useT } from '../../lib/i18n'
import type { Progress } from '../../lib/knowledge'
import { KnowledgeDot } from '../phrases/KnowledgeDot'
import { viewUrl } from '../phrases/view'
import { num } from '../../lib/num'

/** "Started 24 · Known well 9 · Tricky 2", each a link to that list in the phrasebook: same name, same number. */
export function YourPhrases({ progress }: { progress: Progress }) {
  const t = useT('phrases').show
  return (
    <ul className="-my-2 divide-y divide-line">
      {(['started', 'known', 'tricky'] as const)
        .filter((s) => progress[s] > 0)
        .map((s) => (
          <li key={s}>
            <Link to={viewUrl({ show: s })} className="-mx-2 flex min-h-12 items-center gap-2.5 rounded-xl px-2 text-[16px] transition-colors hover:bg-surface-2 active:bg-surface-2">
              <KnowledgeDot knowledge={s === 'started' ? 'learning' : s} />
              <span className="flex-1">{t[s]}</span>
              <span className="font-semibold tabular-nums">{num(progress[s])}</span>
              <ChevronRight size={16} aria-hidden className="-ml-1 shrink-0 text-faint" />
            </Link>
          </li>
        ))}
    </ul>
  )
}
