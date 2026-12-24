import { useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'
import { IconButton } from './IconButton'
import { useModal } from './useModal'

/**
 * Bottom sheet on phones, centered dialog on wide screens. `label` names the dialog when `title`
 * isn't plain text. `footer` stays pinned below the content, which scrolls if the screen is short.
 */
export function Sheet({
  open,
  onClose,
  title,
  label,
  footer,
  children,
}: {
  open: boolean
  onClose: () => void
  title?: ReactNode
  label?: string
  footer?: ReactNode
  children: ReactNode
}) {
  const t = useT('common')
  const panel = useRef<HTMLDivElement>(null)
  useModal(panel, open, onClose)

  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal aria-label={label ?? (typeof title === 'string' ? title : undefined)}>
      <div className="absolute inset-0 bg-overlay animate-fade" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        className="relative flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-[22px] bg-surface pb-safe shadow-sheet outline-none animate-sheet sm:rounded-[22px]"
      >
        <div className="flex shrink-0 items-center gap-2 px-5 pt-4 short:pt-2">
          <div className="min-w-0 flex-1 text-[17px] font-semibold">{title}</div>
          <IconButton label={t.close} onClick={onClose}>
            <X size={20} />
          </IconButton>
        </div>
        <div className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1', footer ? 'pb-2' : 'pb-6')}>{children}</div>
        {footer && <div className="shrink-0 px-5 pb-4 pt-2 short:pb-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
