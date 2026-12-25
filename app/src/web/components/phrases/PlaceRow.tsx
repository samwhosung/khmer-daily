import { useMemo } from 'react'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import type { Deck } from '@shared/content'
import { useArt } from '../../lib/art'
import { useCourse } from '../../lib/course'
import { useT } from '../../lib/i18n'
import type { Place } from '../../lib/places'
import { packNotes } from '../../lib/play/packs'
import { Art } from '../Art'
import { THEME_ART } from './groups'
import { FROM_HOME, viewUrl } from './view'

/**
 * What he typed is the name of a theme, a heading or a set ("pharmacy"): one row that opens it. `onList`:
 * the list opens in this same screen, which has to put the search away first.
 */
export function PlaceRow({ deck, place, onList }: { deck: Deck; place: Place; onList: () => void }) {
  const t = useT('phrases').search
  const course = useCourse()
  const { label, theme, group, pack } = place
  const art = pack?.cover ?? THEME_ART[course][theme?.id ?? ''] ?? ''
  const { svg } = useArt(art)
  const size = useMemo(() => (pack ? packNotes(deck, pack) : deck.notes.filter((n) => n.theme === theme?.id && (!group || n.group === group))).length, [deck, pack, theme, group])
  return (
    <Link
      {...(pack ? { to: `/packs/${pack.id}` } : { to: viewUrl({ theme: theme?.id, group }), state: FROM_HOME, onClick: onList })}
      className="mb-2 mt-1 flex min-h-16 items-center gap-3 rounded-card border border-line bg-surface px-3 py-2 transition-colors hover:bg-surface-2 active:bg-surface-2"
    >
      {svg ? (
        <Art noteId={art} className="size-11" />
      ) : (
        <span aria-hidden className="flex size-11 shrink-0 items-center justify-center text-[28px]">
          {pack?.emoji ?? theme?.emoji}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold leading-tight">{label}</span>{' '}
        <span className="mt-0.5 block text-[13px] leading-tight text-muted">
          {group && theme && `${theme.label} · `}
          {t.size(size, theme?.id === 'talk')}
        </span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />
    </Link>
  )
}
