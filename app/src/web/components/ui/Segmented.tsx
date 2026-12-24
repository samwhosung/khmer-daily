import type { KeyboardEvent, ReactNode } from 'react'
import { cn } from '../../lib/cn'

/** Segmented control (radio group) for 2–5 short options. One stop for the Tab key; the arrow keys choose. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
}: {
  value: T
  options: { value: T; label: ReactNode }[]
  onChange: (value: T) => void
  label: string
  className?: string
}) {
  const chosen = options.findIndex((o) => o.value === value)
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!by) return
    e.preventDefault()
    const to = chosen < 0 ? 0 : (chosen + by + options.length) % options.length
    e.currentTarget.querySelectorAll<HTMLElement>('[role=radio]')[to]?.focus()
    onChange(options[to].value)
  }
  return (
    // 36px options that take taps like 44px ones, also when they need a second row.
    <div role="radiogroup" aria-label={label} onKeyDown={onKey} className={cn('inline-flex flex-wrap gap-y-2 rounded-[22px] bg-surface-2 p-1', className)}>
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={i === Math.max(chosen, 0) ? 0 : -1}
          onClick={() => onChange(o.value)}
          className={cn(
            'relative inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium whitespace-nowrap transition-colors duration-150 after:absolute after:inset-x-0 after:-inset-y-1',
            o.value === value ? 'bg-fg text-bg' : 'text-muted hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
