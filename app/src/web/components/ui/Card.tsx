import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/cn'

/** Surface card: 16px radius, hairline border, no shadow. */
export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className={cn('rounded-card border border-line bg-surface', className)}>
      {children}
    </div>
  )
}

/** Small heading above a group of cards. */
export function SectionTitle({ children, action, id }: { children: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-2 mt-8 flex items-end justify-between gap-3 px-1">
      <h2 id={id} className="text-[15px] font-semibold">
        {children}
      </h2>
      {action}
    </div>
  )
}
