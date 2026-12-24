import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

/**
 * A line of a talk, as in the drawings: theirs is a bubble in ink on the left, his is orange on the right.
 * `also`: his too, only the outline: another one that would do, or one he hasn't said yet. `faint`: said a while ago. `wide`: takes
 * the whole width, for the answer a card is about.
 */
export function Bubble({ by, faint, wide, className, children }: { by: 'them' | 'you' | 'also'; faint?: boolean; wide?: boolean; className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'rounded-[20px] border-2',
        wide ? 'w-full' : 'max-w-[calc(100%-24px)] text-left low:max-w-full',
        by === 'them' ? 'their-bubble self-start rounded-bl-[4px]' : 'self-end rounded-br-[4px]',
        faint ? 'border-faint' : by === 'them' ? 'border-fg' : 'border-accent',
        by === 'you' && !faint && 'his-bubble bg-accent-soft',
        className,
      )}
    >
      {children}
    </div>
  )
}

/** The small word on top of a bubble: "You could say", "Also works", a name. */
export function BubbleLabel({ children }: { children: ReactNode }) {
  return <div className="mb-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted">{children}</div>
}
