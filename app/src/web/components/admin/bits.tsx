// The small pieces the admin page is made of.
import { useId, type ReactNode } from 'react'
import { hasKhmer, translateUrl } from '../../lib/admin/inbox'
import { cn } from '../../lib/cn'
import { Card, SectionTitle } from '../ui/Card'

/** Which app the numbers are about. */
export type View = 'both' | 'km' | 'en'
export const APP_NAMES: Record<string, string> = { km: 'Khmer Daily', en: 'English Daily' }

export function Panel({ title, id, action, children, className }: { title: string; id?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  const own = useId()
  return (
    <section aria-labelledby={own} id={id} className="scroll-mt-4">
      <SectionTitle id={own} action={action}>
        {title}
      </SectionTitle>
      <Card className={cn('p-4', className)}>{children}</Card>
    </section>
  )
}

export function Tile({ value, label, onClick }: { value: string; label: string; onClick?: () => void }) {
  const inside = (
    <>
      <div className="text-[24px] font-bold leading-tight tracking-tight tabular-nums">{value}</div>
      <div className="mt-0.5 text-[13px] text-muted">{label}</div>
    </>
  )
  const box = 'rounded-card border border-line bg-surface px-4 py-3.5 text-left'
  return onClick ? (
    <button type="button" onClick={onClick} className={cn(box, 'flex flex-col items-start transition-colors hover:bg-surface-2')}>
      {inside}
    </button>
  ) : (
    <div className={box}>{inside}</div>
  )
}

export const Note = ({ children, className }: { children: ReactNode; className?: string }) => <p className={cn('mt-3 text-[13px] text-muted', className)}>{children}</p>

export const pct = (part: number, whole: number) => (whole ? `${Math.round((100 * part) / whole)}%` : '–')

export function bytes(n: number | null): string {
  if (n === null) return '–'
  const units = ['B', 'KB', 'MB', 'GB']
  let i = 0
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024
    i++
  }
  return `${n < 10 && i ? n.toFixed(1) : Math.round(n)} ${units[i]}`
}

export const away = { target: '_blank', rel: 'noopener noreferrer' } as const
const link = 'font-medium text-accent underline-offset-2 hover:underline'

/** Beside anything in Khmer, for a maintainer who can't read it. */
export function Translate({ text }: { text: string | null | undefined }) {
  if (!hasKhmer(text)) return null
  return (
    <a href={translateUrl(text)} {...away} className={cn(link, 'inline-block py-1 text-[13px]')}>
      Translate
    </a>
  )
}

export const linkClass = link
