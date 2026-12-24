import { isDialogue, type Note } from '@shared/content'
import { APP_NAME } from '../../lib/app'
import { cn } from '../../lib/cn'
import { useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { TO_A_FRIEND } from '../../lib/i18n/help'
import { useShare } from '../share/SharePhrase'

/** Shares /help with a message in Khmer. Without a share sheet (Facebook's browser on Android) both are copied, not just the link. */
export function useAsk() {
  const t = useT('help')
  const { send, copied, message } = useShare()
  const ask = (text: string, path: string) => {
    const url = location.origin + path
    void send({ title: APP_NAME, text, url, copy: `${text}\n${url}` })
  }
  return { ask, message: copied ? t.copied : message }
}

/**
 * "Ask a Khmer friend": /help with this phrase first, for somebody they know. Khmer Daily only (English Daily's
 * learners speak Khmer), and not for phrases that /help doesn't show.
 */
export function AskFriend({ note, className }: { note: Note; className?: string }) {
  const t = useT('help')
  const { course } = useFace()
  const { ask, message } = useAsk()
  if (course !== 'km' || note.adult) return null
  return (
    <button
      type="button"
      onClick={() => ask(TO_A_FRIEND.phrase(isDialogue(note) ? undefined : note.km), `/help?p=${note.id}`)}
      className={cn('mx-auto mt-2 flex min-h-11 flex-col items-center justify-center px-3 py-1 text-center', className)}
    >
      <span aria-live="polite" className="text-[15px] font-medium text-accent">
        {message ?? t.ask}
      </span>
      <span className="text-[12.5px] text-muted">{t.askSub}</span>
    </button>
  )
}
