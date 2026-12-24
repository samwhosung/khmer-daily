import { useState } from 'react'
import { hasAnswers } from '../../lib/adult'
import { useEventLog } from '../../lib/events'
import { useT } from '../../lib/i18n'
import { chromeLink, IN_APP } from '../../lib/inApp'
import { Sheet } from '../ui/Sheet'
import { LeaveCard, REAL_BROWSER, useWayOut } from './LeaveCard'

/**
 * In another app's browser, on the very first screen and on Today until his first lesson is done: the way out in one line. It
 * asks nothing of whoever stays. On Android the tap opens Chrome; on an iPhone, when that did nothing, or when he has answers
 * to back up first, the card comes up.
 */
export function LeaveLine() {
  const t = useT('facebook').leave
  const answered = hasAnswers(useEventLog().events)
  const [open, setOpen] = useState(false)
  const { stuck, tapped } = useWayOut(() => setOpen(true))
  const look = 'flex min-h-11 items-center rounded-full px-4 text-center transition-colors hover:bg-surface-2'
  const words = (
    <span>
      {t.keep} <span className="font-semibold text-accent">{t.open(REAL_BROWSER)}</span>
    </span>
  )
  return (
    <>
      {IN_APP?.os === 'android' && !stuck && !answered ? (
        <a href={chromeLink(`${location.origin}/`)} onClick={tapped} className={look}>
          {words}
        </a>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className={look}>
          {words}
        </button>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} label={t.open(REAL_BROWSER)}>
        <LeaveCard className="border-0 px-0! pt-0! pb-0!" />
      </Sheet>
    </>
  )
}
