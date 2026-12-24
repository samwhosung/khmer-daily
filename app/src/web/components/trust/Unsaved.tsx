import { useEffect } from 'react'
import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'
import { useStore } from '../../lib/store'
import { roomAtStart, unsavedAnswers, unsavedInAccount, unsavedShown } from '../../lib/trouble'

/**
 * The phone is full and his answers are only in memory: closing the app would lose them, unless they're all in his
 * account already (then it says that). In a session
 * and on Today, part of the page, and no way to close it: it goes when they're saved (lib/events.ts).
 * `today`: also as the app opens again, that the phone is still full and that the last answers are gone.
 */
export function Unsaved({ today, className }: { today?: boolean; className?: string }) {
  const t = useT('trust')
  const unsaved = useStore(unsavedAnswers)
  const inAccount = useStore(unsavedInAccount)
  const { full, lost } = useStore(roomAtStart)
  useEffect(() => {
    unsavedShown.set(unsaved)
    return () => unsavedShown.set(false)
  }, [unsaved])
  const text = unsaved ? (inAccount ? t.unsavedInAccount : t.unsaved) : today && full ? t.fullNow(lost) : today && lost ? t.lost : null
  if (!text) return null
  return (
    <p role="alert" className={cn('rounded-2xl bg-hard-soft px-4 py-2.5 text-[14px] leading-snug font-medium text-fg', className)}>
      {text}
    </p>
  )
}
