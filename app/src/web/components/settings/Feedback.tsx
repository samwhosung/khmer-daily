import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ChevronRight, MessageCircle } from 'lucide-react'
import { useT } from '../../lib/i18n'
import { Card } from '../ui/Card'
import { FeedbackSheet } from './FeedbackSheet'

/** The way to the maintainer, first in Settings, where a stranger with a question finds it. /settings#feedback opens it (from About and Privacy). */
export function Feedback() {
  const t = useT('settings').feedback
  const { hash } = useLocation()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  useEffect(() => {
    if (hash === '#feedback') setOpen(true)
  }, [hash])
  const close = useCallback(() => {
    setOpen(false)
    // Else coming Back to Settings later would open it again.
    if (hash === '#feedback') navigate({ hash: '' }, { replace: true })
  }, [hash, navigate])

  return (
    <Card role="region" aria-label={t.title} className="mt-8">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-16 w-full items-center gap-3.5 rounded-card px-4 py-2.5 text-left transition-colors hover:bg-surface-2"
      >
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
          <MessageCircle size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px]">{t.row}</span>
          <span className="block text-[13px] text-muted">{t.rowSub}</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-faint" aria-hidden />
      </button>
      <FeedbackSheet open={open} onClose={close} />
    </Card>
  )
}
