import { useEffect, useState } from 'react'
import { Check, Share2 } from 'lucide-react'
import { face, isDialogue, type Note } from '@shared/content'
import { APP_COURSE } from '../../lib/app'
import { useT } from '../../lib/i18n'
import { share } from '../../lib/share'
import { Button } from '../ui/Button'

/** Shares, and says so when all it could do was copy the link (nothing else on screen would). */
export function useShare() {
  const t = useT('facebook').share
  const [said, setSaid] = useState<'copied' | 'failed' | null>(null)
  useEffect(() => {
    if (!said) return
    const timer = setTimeout(() => setSaid(null), 2500)
    return () => clearTimeout(timer)
  }, [said])
  const send = async (what: Parameters<typeof share>[0]) => {
    const how = await share(what)
    setSaid(how === 'copied' || how === 'failed' ? how : null)
  }
  return { send, copied: said === 'copied', message: said && t[said] }
}

/** The phrase in a line, for the message: “How much?” in Khmer: pon-maan? */
function inWords(n: Note): string {
  if (APP_COURSE === 'km' && isDialogue(n)) return `A conversation in Khmer: ${n.en}`
  const { target, meaning } = face(APP_COURSE, n)
  return APP_COURSE === 'en' ? `${target} = ${meaning}` : `“${meaning}” in Khmer: ${target}`
}

/** "Send to a friend": a clean link to this phrase, with the phrase in words. */
export function SharePhrase({ note }: { note: Note }) {
  const t = useT('facebook').share
  const { send, copied, message } = useShare()
  const title = inWords(note)
  return (
    <Button variant="secondary" icon={copied ? <Check size={18} /> : <Share2 size={18} />} onClick={() => void send({ title, text: title, url: `${location.origin}/phrases/${note.id}` })}>
      <span aria-live="polite">{message ?? t.phrase}</span>
    </Button>
  )
}
