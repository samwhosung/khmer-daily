import { useEffect } from 'react'
import { useT } from '../../lib/i18n'
import { useTapGuard } from '../ui/ActionBar'

const VISIBLE_MS = 4000

/**
 * A short message above the rating bar ("Previous card hidden"), with Undo while it can be taken back. An answer needs
 * none: Undo is in the top bar.
 */
export function StudyToast({ text, onUndo, onDismiss }: { text: string | null; onUndo?: () => void; onDismiss: () => void }) {
  const t = useT('study').topBar
  // It comes up where the sheet's buttons were.
  const tap = useTapGuard(text ?? '')
  useEffect(() => {
    if (!text) return
    const timer = setTimeout(onDismiss, VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [text, onDismiss])

  if (!text) return null
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-full flex justify-center px-4 pb-1">
      <div key={text} role="status" className="flex min-h-10 items-center rounded-full bg-fg px-4 py-2 text-[14px] font-medium text-bg shadow-sheet animate-rise">
        {text}
        {onUndo && (
          <>
            <span aria-hidden className="ml-2">
              ·
            </span>
            <button type="button" {...tap(onUndo)} className="pointer-events-auto -my-2 -mr-4 min-h-11 shrink-0 rounded-full pl-2 pr-4 font-bold underline underline-offset-4 khmer:no-underline">
              {t.undo}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
