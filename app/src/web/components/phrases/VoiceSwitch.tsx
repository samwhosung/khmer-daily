import type { KeyboardEvent } from 'react'
import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'

export type Voice = 'him' | 'her'

/** Whose voice plays, for a phrase that has both. Small: beside play and slow. */
export function VoiceSwitch({ value, onChange }: { value: Voice; onChange: (v: Voice) => void }) {
  const t = useT('phrases').page
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    e.currentTarget.querySelector<HTMLElement>('[aria-checked=false]')?.focus()
    onChange(value === 'him' ? 'her' : 'him')
  }
  return (
    <div role="radiogroup" aria-label={t.voice} onKeyDown={onKey} className="inline-flex rounded-full bg-surface-2 p-0.5">
      {(['him', 'her'] as const).map((v) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={v === value}
          tabIndex={v === value ? 0 : -1}
          onClick={() => onChange(v)}
          className={cn(
            'relative inline-flex h-8 items-center rounded-full px-3 text-[14px] font-medium transition-colors after:absolute after:inset-x-0 after:-inset-y-1.5',
            v === value ? 'bg-fg text-bg' : 'text-muted hover:text-fg',
          )}
        >
          {t[v]}
        </button>
      ))}
    </div>
  )
}
