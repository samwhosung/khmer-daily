import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { APP_FEEDBACK_ID } from '@shared/api'
import { deckStore } from '../../lib/content'
import { useCourse } from '../../lib/course'
import { sendFlag } from '../../lib/flags'
import { useT } from '../../lib/i18n'
import { thisPhoneAndApp } from '../../lib/phone'
import { SentAlong } from '../SentAlong'
import { Button } from '../ui/Button'
import { Sheet } from '../ui/Sheet'

const field = 'w-full rounded-2xl bg-surface-2 px-4 py-3 text-[16px] placeholder:text-muted'

/** Leaves room for `detail` within the server's limit (2,000). */
const MAX_TEXT = 1800

/**
 * Feedback about the app itself (not one phrase). It rides the flags list (no account, queued offline):
 * a 'comment' flag on the app's own id, with the optional contact in `suggestion`.
 * Also on the error screens (`detail`: what went wrong, sent as the message's last line), so it needs
 * neither the phrases nor storage.
 */
export function FeedbackSheet({ open, onClose, detail }: { open: boolean; onClose: () => void; detail?: string }) {
  const t = useT('settings').feedback
  const { waits } = useT('trust')
  const course = useCourse()
  const [text, setText] = useState('')
  const [contact, setContact] = useState('')
  const [state, setState] = useState<'editing' | 'sending' | 'sent' | 'waiting' | 'failed'>('editing')

  useEffect(() => {
    if (state !== 'sent' && state !== 'waiting') return
    const timer = setTimeout(() => {
      onClose()
      setText('')
      setContact('')
      setState('editing')
    }, 1800)
    return () => clearTimeout(timer)
  }, [state, onClose])

  const submit = async () => {
    if (!text.trim()) return
    setState('sending')
    try {
      const sent = await sendFlag({
        noteId: APP_FEEDBACK_ID[course],
        kind: 'comment',
        text: detail ? `${text.trim()}\n\n(${detail})` : text.trim(),
        suggestion: contact.trim() || undefined,
        deckVersion: deckStore.get().deck?.version,
        phone: thisPhoneAndApp(),
      })
      setState(sent ? 'sent' : 'waiting')
    } catch {
      setState('failed')
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={t.row}>
      {state === 'sent' || state === 'waiting' ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center animate-rise" role="status">
          <div className="flex size-14 items-center justify-center rounded-full bg-good-soft text-good">
            <Check size={28} strokeWidth={2.5} />
          </div>
          <div className="text-[17px] font-semibold">{state === 'sent' ? t.thanks : waits}</div>
        </div>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-muted">{t.message}</span>
            <textarea
              rows={5}
              maxLength={MAX_TEXT}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t.messageHint}
              className={`${field} resize-none`}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-muted">{t.contact}</span>
            <input maxLength={500} value={contact} onChange={(e) => setContact(e.target.value)} placeholder={t.contactHint} className={field} />
          </label>
          <SentAlong detail={detail} />
          {state === 'failed' && <p className="text-[14px] text-again">{t.failed}</p>}
          <Button type="submit" size="lg" block disabled={!text.trim()} loading={state === 'sending'}>
            {t.send}
          </Button>
        </form>
      )}
    </Sheet>
  )
}
