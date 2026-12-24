import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  block?: boolean
  loading?: boolean
  icon?: ReactNode
}

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-accent-fg hover:brightness-105 active:brightness-95',
  secondary: 'bg-surface-2 text-fg hover:bg-line/60',
  ghost: 'bg-transparent text-muted hover:text-fg hover:bg-surface-2',
  danger: 'bg-again-soft text-again hover:brightness-105',
}

// Taller only when the words need it: big phone text, two lines.
const sizes: Record<Size, string> = {
  sm: 'min-h-9 px-4 py-1 text-[14px]',
  md: 'min-h-11 px-5 py-1.5 text-[15px]',
  lg: 'min-h-14 px-7 py-2 text-[17px]',
}

/** Pill button. One `primary` per screen. */
export function Button({ variant = 'primary', size = 'md', block, loading, icon, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full font-semibold select-none',
        'transition-[filter,background-color,color,transform] duration-150 active:scale-[0.98]',
        'disabled:opacity-50 disabled:pointer-events-none',
        variants[variant],
        sizes[size],
        block && 'w-full',
        className,
      )}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  )
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block size-4 rounded-full border-2 border-current border-r-transparent animate-spin', className)}
    />
  )
}
