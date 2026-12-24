import { useEffect, useRef } from 'react'
import type { Theme } from '@shared/content'
import { useT } from '../../lib/i18n'
import { ToggleChip } from '../ui/Chip'

/** Horizontally scrolling theme filter, the chosen one in the middle. `null` = all themes. */
export function ThemeChips({ themes, value, onChange }: { themes: Theme[]; value: string | null; onChange: (id: string | null) => void }) {
  const row = useRef<HTMLDivElement>(null)
  const t = useT('phrases').list

  useEffect(() => {
    const el = row.current
    const chip = el?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (el && chip) el.scrollLeft = chip.offsetLeft - (el.clientWidth - chip.offsetWidth) / 2
  }, [value])

  return (
    <div
      ref={row}
      role="group"
      aria-label={t.themes}
      className="relative -mx-4 -my-1 flex gap-2 overflow-x-auto px-4 py-1 [mask-image:linear-gradient(to_right,transparent,black_16px,black_calc(100%-32px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <ToggleChip selected={value === null} onClick={() => onChange(null)}>
        {t.allThemes}
      </ToggleChip>
      {themes.map((t) => (
        <ToggleChip key={t.id} selected={value === t.id} onClick={() => onChange(value === t.id ? null : t.id)}>
          <span aria-hidden>{t.emoji}</span>
          {t.label}
        </ToggleChip>
      ))}
    </div>
  )
}
