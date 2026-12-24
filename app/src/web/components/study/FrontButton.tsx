import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { TAP_44 } from '../ui/PlayButton'

/** A quiet button on a card front: never reveals the card (the front's tap target is the whole card). */
export function FrontButton({ onClick, icon, children }: { onClick: () => void; icon?: ReactNode; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className={cn(
        TAP_44,
        'inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 low:px-2 text-[14px] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-fg',
      )}
    >
      {icon}
      {children}
    </button>
  )
}
