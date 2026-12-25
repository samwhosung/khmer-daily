import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useSettled } from './ActionBar'
import { IconButton } from './IconButton'
import { useLeave } from './useLeave'

/**
 * A screen outside the tabs: full height, its own back button and title, the page scrolls. Back
 * returns where he came from (a study session, a phrase); `back` is only for a deep link or a fresh tab.
 * It takes no taps at first: the second tap of a double tap on the screen before mustn't open a row or go
 * back once more.
 */
export function BackScreen({ title, back, backLabel, children }: { title: ReactNode; back: string; backLabel: string; children: ReactNode }) {
  const leave = useLeave(back)
  const settled = useSettled(useLocation().key)
  return (
    <div className={cn('min-h-dvh bg-bg', !settled && 'pointer-events-none')}>
      <header className="sticky top-0 z-10 border-b border-line bg-bg/95 pt-safe backdrop-blur">
        <div className="mx-auto flex min-h-14 max-w-2xl items-center gap-1 px-2">
          <IconButton label={backLabel} onClick={leave}>
            <ArrowLeft size={22} />
          </IconButton>
          <h1 className="line-clamp-2 min-w-0 flex-1 text-balance pr-11 text-center text-[16px] font-semibold leading-tight">{title}</h1>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 pb-safe">{children}</main>
    </div>
  )
}
