import { useLayoutEffect, useRef } from 'react'
import { useT } from '../../lib/i18n'
import type { Progress } from '../../lib/knowledge'
import { ToggleChip } from '../ui/Chip'
import { KnowledgeDot } from './KnowledgeDot'
import type { Show } from './view'
import { num } from '../../lib/num'

const CHIP = '!gap-1 !px-2.5 !text-[13px]'

const FILTERS = ['started', 'known', 'tricky', 'new'] as const

/**
 * Which phrases to list, by how well he knows them, with the numbers Today and Stats show. Each chip carries its dot,
 * so it doubles as the rows' legend. One with nothing in it isn't there; before his first phrase there are none.
 */
export function ShowChips({ value, onChange, progress }: { value: Show | null; onChange: (show: Show | null) => void; progress: Progress }) {
  const t = useT('phrases')
  const row = useRef<HTMLDivElement>(null)
  const count = { ...progress, new: progress.total - progress.started }
  const filters = FILTERS.filter((s) => count[s] > 0 || s === value)
  // Opened from Stats, or back from a phrase: the last ones lie past the edge, and then none looks chosen.
  useLayoutEffect(() => {
    const el = row.current
    const chip = el?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (el && chip) el.scrollLeft = Math.min(chip.offsetLeft - 16, Math.max(el.scrollLeft, chip.offsetLeft + chip.offsetWidth + 16 - el.clientWidth))
  }, [value, filters.length])
  if (!progress.started && !value) return null
  return (
    <div
      ref={row}
      role="group"
      aria-label={t.show.label}
      className="relative -mx-4 flex gap-1 overflow-x-auto px-4 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <ToggleChip selected={value === null} onClick={() => onChange(null)} className={CHIP}>
        {t.list.all}
      </ToggleChip>
      {filters.map((s) => (
        <ToggleChip key={s} selected={value === s} onClick={() => onChange(value === s ? null : s)} className={CHIP}>
          <KnowledgeDot knowledge={s === 'started' ? 'learning' : s} />
          {t.show[s]}
          {/* Of the new ones there are thousands: that number says nothing. */}
          {s !== 'new' && <span className="tabular-nums opacity-70">{num(count[s])}</span>}
        </ToggleChip>
      ))}
    </div>
  )
}
