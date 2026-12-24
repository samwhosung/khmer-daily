import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { useFocusFirst } from '../ui/useFocusFirst'

/** The help he asked for, in the place of its button: it takes the focus over, so a screen reader reads it out and goes on from there. */
export function Hint({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div ref={useFocusFirst<HTMLDivElement>()} tabIndex={-1} className={cn('outline-none animate-fade', className)}>
      {children}
    </div>
  )
}
