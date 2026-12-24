import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useT } from '../../lib/i18n'
import { num } from '../../lib/num'
import { IconButton } from '../ui/IconButton'

/**
 * ‹ 23 / 191 › in the page's top bar, where it covers nothing. Swiping does the same; this is for
 * anyone who doesn't think to swipe (and for the mouse). Out of all the phrases (`counted` false) the number
 * says nothing to the eye; a screen reader still hears from it that the arrow did something.
 */
export function BrowseBar({ at, total, counted, onPrev, onNext }: { at: number; total: number; counted: boolean; onPrev: () => void; onNext: () => void }) {
  const t = useT('phrases').page
  return (
    <nav aria-label={t.browse} className="flex items-center">
      <IconButton label={t.prev} onClick={onPrev} disabled={at <= 0}>
        <ChevronLeft size={22} />
      </IconButton>
      <span aria-live="polite" className={counted ? 'min-w-[72px] text-center text-[13px] font-medium tabular-nums text-muted max-[319px]:sr-only' : 'sr-only'}>
        {num(at + 1)} / {num(total)}
      </span>
      <IconButton label={t.next} onClick={onNext} disabled={at >= total - 1}>
        <ChevronRight size={22} />
      </IconButton>
    </nav>
  )
}
