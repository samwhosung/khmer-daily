import { useState } from 'react'
import { hasNamed, markNamed } from '../../lib/helper'
import { sendThanks } from '../../lib/recordApi'
import { BiButton, BiText } from '../record/ui'
import { useTapGuard } from '../ui/ActionBar'
import { H } from './strings'

/** Not before they have really helped. */
const FROM = 10

/** "Would you like your name on the thank-you list?", asked under the thank-you until they have given one. A line to tap: the field, and the keyboard with it, only come for who wants that. */
export function AskName({ token, answers }: { token: string; answers: number }) {
  const [before] = useState(hasNamed)
  const [name, setName] = useState('')
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<'ask' | 'busy' | 'failed' | 'sent'>('ask')
  const tap = useTapGuard('name')
  if (before || answers < FROM) return null
  if (state === 'sent')
    return (
      <p role="status" className="mt-5">
        <BiText v={H.named} className="items-center" km="text-[15px]" en="text-[12.5px] text-muted" />
      </p>
    )
  if (!open)
    return (
      <button type="button" {...tap(() => setOpen(true))} className="mt-5 min-h-11 w-full py-1 text-muted active:underline">
        <BiText v={H.name} className="items-center" km="text-[14.5px] leading-relaxed underline decoration-line underline-offset-4" en="text-[12px]" />
      </button>
    )
  const send = async () => {
    setState('busy')
    try {
      await sendThanks(token, name.trim())
      markNamed()
      setState('sent')
    } catch {
      setState('failed')
    }
  }
  return (
    <form
      className="mt-5 w-full rounded-[var(--radius-card)] border border-line p-4 text-left"
      onSubmit={(e) => {
        e.preventDefault()
        void send()
      }}
    >
      <label>
        <BiText v={H.name} km="text-[15px] leading-relaxed" en="text-[12.5px] text-muted" />
        <span className="mt-2 flex gap-2">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            autoComplete="off"
            className="min-w-0 flex-1 rounded-2xl bg-surface-2 px-4 py-3 text-[16px]"
          />
          <BiButton v={H.send} type="submit" disabled={!name.trim() || state === 'busy'} />
        </span>
      </label>
      <BiText v={H.nameHint} className="mt-2 text-muted" km="text-[13px]" en="text-[12px]" />
      {state === 'failed' && (
        <p role="alert" className="mt-2 text-again">
          <BiText v={H.failed} km="text-[14px]" en="text-[12px]" />
        </p>
      )}
    </form>
  )
}
