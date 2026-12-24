import { Share2 } from 'lucide-react'
import { APP_NAME } from '../../lib/app'
import { useT } from '../../lib/i18n'
import { Card } from '../ui/Card'
import { useShare } from './SharePhrase'

/** In Settings: an installed app has no address bar to copy from. */
export function TellAFriend() {
  const t = useT('facebook').share
  const { send, message } = useShare()
  return (
    <Card className="mt-8">
      <button
        type="button"
        onClick={() => void send({ title: APP_NAME, text: t.appText, url: `${location.origin}/` })}
        className="flex min-h-16 w-full items-center gap-3.5 rounded-card px-4 py-2.5 text-left transition-colors hover:bg-surface-2"
      >
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
          <Share2 size={19} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px]">{t.app}</span>
          <span aria-live="polite" className="block text-[13px] text-muted">
            {message ?? t.appHint}
          </span>
        </span>
      </button>
    </Card>
  )
}
