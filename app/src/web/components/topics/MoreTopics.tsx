import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'

/** Which lists he has opened: still open when Back brings him to the same place in them. For the app session only. */
const opened = new Set<string>()

/** The themes or sets of topics he didn't pick: one quiet row that opens in place. `list` names it, `names` are the ones behind it. */
export function MoreTopics({ list, names, children }: { list: 'themes' | 'packs'; names: string[]; children: ReactNode }) {
  const t = useT('people')
  const [open, setOpen] = useState(opened.has(list))
  const toggle = () => {
    if (open) opened.delete(list)
    else opened.add(list)
    setOpen(!open)
  }
  return (
    <div className="mt-2">
      <button type="button" aria-expanded={open} onClick={toggle} className="flex min-h-12 w-full items-center gap-1.5 rounded-xl px-1 text-left text-[15px] font-medium text-muted transition-colors hover:text-fg">
        <span className="min-w-0">
          <span className="block">{t.more}</span>
          <span className="block truncate text-[13px] font-normal">{names.join(' · ')}</span>
        </span>
        <ChevronDown size={18} aria-hidden className={cn('shrink-0 transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {open && <div className="animate-fade">{children}</div>}
    </div>
  )
}
