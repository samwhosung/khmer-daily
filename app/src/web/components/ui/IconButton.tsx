import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/cn'

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Required: read by screen readers and shown as a tooltip. */
  label: string
  children: ReactNode
  tone?: 'plain' | 'soft'
}

/** 44×44 round icon button. */
export function IconButton({ label, children, tone = 'plain', className, ...rest }: IconButtonProps) {
  return (
    <button
      {...rest}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-150',
        tone === 'plain' ? 'text-muted hover:text-fg hover:bg-surface-2' : 'bg-surface-2 text-fg hover:bg-line',
        'disabled:opacity-40 disabled:pointer-events-none',
        className,
      )}
    >
      {children}
    </button>
  )
}
