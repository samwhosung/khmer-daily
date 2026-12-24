import { ChevronRight, HeartHandshake } from 'lucide-react'
import { otherAppUrl, useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { TO_A_FRIEND } from '../../lib/i18n/help'
import { Card } from '../ui/Card'
import { useAsk } from './AskFriend'

/** /help, for this app's phrases: it lives at Khmer Daily's address. */
export const helpUrl = (course: 'km' | 'en') => (course === 'en' ? `${otherAppUrl()}help?app=en` : '/help')

/**
 * In Settings. Khmer Daily's learners can't check Khmer themselves: they send the page to somebody who can.
 * English Daily's speak it, so theirs opens it.
 */
export function HelpRow() {
  const t = useT('help')
  const { course } = useFace()
  const { ask, message } = useAsk()
  const row = 'flex min-h-16 w-full items-center gap-3.5 rounded-card px-4 py-2.5 text-left transition-colors hover:bg-surface-2'
  const inside = (
    <>
      <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
        <HeartHandshake size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px]">{t.row}</span>
        <span aria-live="polite" className="block text-[13px] text-muted">
          {message ?? t.rowSub}
        </span>
      </span>
    </>
  )
  return (
    <Card className="mt-3">
      {course === 'en' ? (
        <a href={helpUrl('en')} className={row}>
          {inside}
          <ChevronRight size={18} className="shrink-0 text-faint" aria-hidden />
        </a>
      ) : (
        <button type="button" onClick={() => ask(TO_A_FRIEND.help, '/help')} className={row}>
          {inside}
        </button>
      )}
    </Card>
  )
}
