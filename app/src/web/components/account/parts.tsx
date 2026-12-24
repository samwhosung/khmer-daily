import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { showCode } from '@shared/code'
import { cn } from '../../lib/cn'

/** A settings row that opens something. */
export function TapRow({ icon, label, hint, danger, onClick }: { icon: ReactNode; label: string; hint?: string; danger?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-16 w-full items-center gap-3.5 rounded-card px-4 py-2.5 text-left transition-colors hover:bg-surface-2">
      <span
        aria-hidden
        className={cn('flex size-10 shrink-0 items-center justify-center rounded-full', danger ? 'bg-again-soft text-again' : 'bg-accent-soft text-accent')}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px]">{label}</span>
        {hint && <span className="block text-[13px] text-muted">{hint}</span>}
      </span>
      <ChevronRight size={18} className="shrink-0 text-faint" aria-hidden />
    </button>
  )
}

/** One of two ways to go on, with what it means under it. */
export function Choice({ icon, label, hint, warn, disabled, onClick }: { icon: ReactNode; label: string; hint?: string; warn?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-16 w-full items-center gap-3.5 rounded-2xl bg-surface-2 px-4 py-3 text-left transition-colors hover:bg-line/60 disabled:opacity-50"
    >
      <span aria-hidden className="shrink-0 text-muted">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold">{label}</span>
        {hint && <span className={cn('mt-0.5 block text-[14px] leading-snug', warn ? 'text-again' : 'text-muted')}>{hint}</span>}
      </span>
    </button>
  )
}

/** The backup code, big, in two lines of two groups: easy to write down and to compare (smaller where big phone text leaves no room). Read out digit by digit. */
export function CodeDigits({ code }: { code: string }) {
  return (
    <div className="rounded-2xl bg-surface-2 px-3 py-4 text-center select-all">
      {/* Not selected with the rest: whoever copies by hand would get the digits twice. */}
      <span className="sr-only select-none">{showCode(code).split('').join(' ')}</span>
      <span aria-hidden className="mx-auto grid w-fit grid-cols-2 gap-x-6 gap-y-1 text-[32px] max-[259px]:gap-x-4 max-[259px]:text-[24px] font-bold leading-tight tracking-wide tabular-nums">
        {showCode(code)
          .split(' ')
          .map((group, i) => (
            <span key={i}>{group} </span>
          ))}
      </span>
    </div>
  )
}

/** What went wrong, read out as it appears. */
export const Problem = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="text-[14px] leading-snug text-again">
    {children}
  </p>
)
