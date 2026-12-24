import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { BookOpen, Check, ChevronRight, EyeOff, MoonStar, Star } from 'lucide-react'
import { getNote, useDeck } from '../../lib/content'
import { useT } from '../../lib/i18n'
import { setSaved, useSaved } from '../../lib/saved'
import { Sheet } from '../ui/Sheet'

const row = 'flex min-h-16 w-full items-center gap-3.5 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-surface-2'

function Row({ icon, title, sub }: { icon: ReactNode; title: string; sub: string }) {
  return (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-medium">{title}</span>
        <span className="block text-[13px] text-muted">{sub}</span>
      </span>
    </>
  )
}

/** ⋯ for the current card: he knew it already, skip it for today, stop showing it, save it, or look it up in the phrasebook. */
export function MoreSheet({
  noteId,
  onClose,
  onKnown,
  toSay,
  onBury,
  onSuspend,
}: {
  noteId: string | null
  onClose: () => void
  /**
   * On a first look: he knew this phrase before the app. In here and not on the card, where it would lie under a thumb that taps on
   * without looking, and send away for weeks a phrase he has never seen.
   */
  onKnown?: () => void
  /** Its other card, to say it, is still to come: he's asked for that once all the same. */
  toSay?: boolean
  onBury: () => void
  onSuspend: () => void
}) {
  const t = useT('study').more
  const p = useT('phrases').page
  const { deck } = useDeck()
  const note = deck && noteId ? getNote(deck, noteId) : undefined
  const saved = useSaved().includes(noteId ?? '')
  const run = (fn: () => void) => () => {
    onClose()
    fn()
  }
  return (
    <Sheet open={noteId !== null} onClose={onClose} title={t.title}>
      <div className="-mx-2 flex flex-col pb-2">
        {onKnown && (
          <button type="button" className={row} onClick={run(onKnown)}>
            <Row icon={<Check size={19} />} title={t.known} sub={toSay ? t.knownSay : t.knownSub} />
          </button>
        )}
        <button type="button" className={row} onClick={run(onBury)}>
          <Row icon={<MoonStar size={19} />} title={t.bury} sub={t.burySub} />
        </button>
        <button type="button" className={row} onClick={run(onSuspend)}>
          <Row icon={<EyeOff size={19} />} title={t.suspend} sub={t.suspendSub} />
        </button>
        {note && (
          <button type="button" className={row} onClick={() => void setSaved(note, !saved)}>
            <Row icon={<Star size={19} className={saved ? 'fill-current text-accent' : undefined} />} title={saved ? p.unsave : p.save} sub={p.savedSub} />
          </button>
        )}
        <Link to={`/phrases/${noteId}`} className={row} onClick={onClose}>
          <Row icon={<BookOpen size={19} />} title={t.open} sub={t.openSub} />
          <ChevronRight size={18} className="text-faint" aria-hidden />
        </Link>
      </div>
    </Sheet>
  )
}
