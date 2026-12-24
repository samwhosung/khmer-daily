import { useState } from 'react'
import { MessageCircle, Share2 } from 'lucide-react'
import { share } from '../../lib/share'
import { BiButton } from '../record/ui'
import { useTapGuard } from '../ui/ActionBar'
import type { Bi } from '../record/strings'
import { H } from './strings'

/** Shares, or copies and says so in Khmer. Where neither works the button says `otherwise`. Not for the second tap of a double tap on the last answer. */
function Send({ v, what, otherwise, tell }: { v: Bi; what: Parameters<typeof share>[0]; otherwise: Bi; tell?: boolean }) {
  const [how, setHow] = useState<Awaited<ReturnType<typeof share>> | null>(null)
  const tap = useTapGuard('thanks')
  return (
    <div aria-live="polite">
      <BiButton
        v={how === 'copied' ? H.copied : how === 'failed' ? otherwise : v}
        variant={tell ? 'primary' : 'secondary'}
        icon={tell ? <MessageCircle size={20} /> : <Share2 size={18} />}
        className={tell ? 'w-full' : 'mt-2'}
        {...tap(() => void share(what).then(setHow))}
      />
    </div>
  )
}

/** Under the thank-you: /help for somebody else, with a line in Khmer. */
export function SendOn() {
  const url = `${location.origin}/help`
  return <Send v={H.share} what={{ title: 'Khmer Daily', text: H.invite, url, copy: `${H.invite}\n${url}` }} otherwise={{ km: `${location.host}/help`, en: '' }} />
}

/** After the phrase a friend asked about: the answer as a message to them (`text`: forFriend), with the link to the phrase. */
export function TellFriend({ text, noteId }: { text: string; noteId: string }) {
  const url = `${location.origin}/phrases/${noteId}`
  return <Send tell v={H.tellFriend} what={{ title: 'Khmer Daily', text, url, copy: `${text}\n${url}` }} otherwise={H.notCopied} />
}
