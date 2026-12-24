import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { APP_COURSE, APP_NAME } from '../../lib/app'
import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'
import { Button } from '../ui/Button'
import { IconButton } from '../ui/IconButton'
import { useBackCloses, useCoverApp } from '../ui/useModal'
import { FromSafari } from './SignInLine'

/** Where a step is in the first run, and its ways out. */
export interface Place {
  at: number
  of: number
  /** The very first screen: it says what this is, and doesn't fade in (Today would show through). */
  first?: boolean
  onBack?: () => void
  onSkip: () => void
}

/** Full screen: where he is, Skip, a heading that takes the focus, and the thumb zone below (which waits while `ready` is false). */
export function Frame({ at, of, first, onBack, onSkip, title, ready = true, footer, children }: Place & { title: string; ready?: boolean; footer?: ReactNode; children: ReactNode }) {
  const t = useT('intro')
  const { back } = useT('common')
  const heading = useRef<HTMLHeadingElement>(null)
  const about = useId()
  useEffect(() => heading.current?.focus({ preventScroll: true }), [at])
  // Today is underneath.
  useCoverApp()
  useBackCloses(!!onBack, onBack ?? onSkip)
  const onKeyDown = (e: KeyboardEvent) => {
    // Not from a sheet over it: React hands its keys up here too.
    if (e.key !== 'Escape' || !e.currentTarget.contains(e.target as Node)) return
    e.preventDefault()
    onSkip()
  }
  return (
    <div role="dialog" aria-modal aria-label={t.first.label} aria-describedby={first ? about : undefined} onKeyDown={onKeyDown} className={cn('fixed inset-0 flex flex-col bg-bg', !first && 'animate-fade')}>
      <header className="mx-auto flex w-full max-w-md shrink-0 items-center gap-1.5 px-5 pt-safe low:landscape:max-w-2xl">
        {onBack && (
          <IconButton label={back} onClick={onBack} className="-ml-3">
            <ArrowLeft size={20} />
          </IconButton>
        )}
        <div role="img" aria-label={t.first.step(at + 1, of)} className="flex min-w-0 flex-1 gap-1.5">
          {Array.from({ length: of }, (_, i) => (
            <span key={i} className={cn('h-1.5 min-w-0 max-w-6 flex-1 rounded-full', i <= at ? 'bg-accent' : 'bg-line')} />
          ))}
        </div>
        <Button variant="ghost" onClick={onSkip} className="-mr-5 my-1.5">
          {t.skip}
        </Button>
      </header>
      <main className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className={cn('mx-auto flex min-h-full w-full max-w-md flex-col px-5 pb-4 low:landscape:max-w-2xl', footer && (first ? 'short:pb-0' : 'low:pb-0'))}>
          {first && <Brand id={about} />}
          {first && <FromSafari />}
          <h2 ref={heading} tabIndex={-1} className="pt-3 text-[26px] font-bold leading-tight tracking-tight text-balance outline-none short:pt-0 short:text-[23px] low:text-[20px]">
            {title}
          </h2>
          {children}
        </div>
      </main>
      <div className={cn('shrink-0', !ready && 'pointer-events-none')}>{footer}</div>
    </div>
  )
}

/** What he has opened: a link from a friend says little, and a home-screen icon nothing. With big phone text only the name and that it's free, or the question's answers are out of sight. */
function Brand({ id }: { id: string }) {
  const t = useT('people')
  return (
    <div id={id} className="mb-5 mt-3 flex items-center gap-3.5 short:mb-3 short:mt-1 low:mb-2 low:mt-0">
      <img src={APP_COURSE === 'en' ? '/favicon-en.svg' : '/favicon.svg'} alt="" className="size-14 shrink-0 rounded-[14px] short:size-12 low:hidden" />
      <div className="min-w-0">
        <p lang="en" className="text-[17px] font-bold leading-tight">
          {APP_NAME}
        </p>
        <p className="mt-0.5 text-[14px] leading-snug text-muted">
          <span className="low:hidden">{t.what}</span> <span className="block font-medium text-fg">{t.free}</span>
        </p>
      </div>
    </div>
  )
}
