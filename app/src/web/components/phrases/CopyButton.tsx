import { useEffect, useState } from 'react'
import { Check, Copy, X } from 'lucide-react'
import { useT } from '../../lib/i18n'
import { copyText } from '../../lib/share'
import { Button, type ButtonProps } from '../ui/Button'
import { IconButton } from '../ui/IconButton'

/** `done` says for a moment how a copy went. Where it can't work, the text is on screen: he can select it. */
function useCopy(text: string) {
  const [done, setDone] = useState<'copied' | 'noCopy' | null>(null)
  useEffect(() => {
    if (!done) return
    const id = setTimeout(() => setDone(null), 2000)
    return () => clearTimeout(id)
  }, [done])
  const copy = () => void copyText(text).then((ok) => setDone(ok ? 'copied' : 'noCopy'))
  return { done, copy }
}

/**
 * Puts a phrase on the clipboard, to paste into a chat. A note's Khmer goes as it is: the build
 * writes it the way people type, with no spaces between words, only where a sentence pauses.
 */
export function CopyButton({ text, variant = 'secondary', ...button }: { text: string } & Pick<ButtonProps, 'variant' | 'size' | 'block' | 'className'>) {
  const { done, copy } = useCopy(text)
  const t = useT('phrases').page
  return (
    <Button {...button} variant={variant} icon={done === 'copied' ? <Check size={18} /> : !done && <Copy size={18} />} onClick={copy}>
      <span aria-live="polite">{t[done ?? 'copy']}</span>
    </Button>
  )
}

/** The same as an icon, at the end of a line. */
export function CopyIcon({ text }: { text: string }) {
  const { done, copy } = useCopy(text)
  const t = useT('phrases').page
  return (
    <>
      <IconButton label={`${t.copy}: ${text}`} onClick={copy}>
        {done === 'copied' ? <Check size={18} /> : done ? <X size={18} /> : <Copy size={18} />}
      </IconButton>
      <span role="status" className="sr-only">
        {done && t[done]}
      </span>
    </>
  )
}
