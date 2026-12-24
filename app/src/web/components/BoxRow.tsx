import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'

/** The box under a phrase: everything there is to know about it, row by row. */
export const BOX = 'w-full divide-y divide-line rounded-2xl bg-surface-2 text-left text-[15px] leading-relaxed'

/** A row of it, with what it's about on top. */
export function BoxText({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="px-4 py-3">
      {label && <BoxLabel>{label}</BoxLabel>}
      {children}
    </div>
  )
}

export const BoxLabel = ({ children }: { children: ReactNode }) => <div className="mb-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted">{children}</div>

/** A row that leads somewhere: for a button or a link, with BoxRowText in it. */
export const BOX_ROW = 'flex min-h-12 w-full items-center gap-2 px-4 py-2 text-left font-medium'

export function BoxRowText({ children }: { children: ReactNode }) {
  return (
    <>
      <span className="min-w-0 flex-1">{children}</span>
      <ChevronRight size={17} className="shrink-0 text-faint" aria-hidden />
    </>
  )
}
