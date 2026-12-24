import type { CardKind } from '@shared/content'
import { useEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import type { FlagKind } from '@shared/api'
import { getNote, useDeck } from '../../lib/content'
import { useFace } from '../../lib/course'
import { drillSet } from '../../lib/drill'
import { shownOf, shownText } from '../../lib/flagged'
import { sendFlag } from '../../lib/flags'
import { useT } from '../../lib/i18n'
import { findSentence } from '../../lib/play/mix'
import { thisPhoneAndApp } from '../../lib/phone'
import { AskFriend } from '../help/AskFriend'
import { SentAlong } from '../SentAlong'
import { Button } from '../ui/Button'
import { ToggleChip } from '../ui/Chip'
import { Sheet } from '../ui/Sheet'

const KINDS: { kind: FlagKind; emoji: string }[] = [
  { kind: 'wrong', emoji: '❌' },
  { kind: 'unnatural', emoji: '🤔' },
  { kind: 'comment', emoji: '💬' },
]

/** Two lines to read; ✕ or a tap beside the sheet closes it sooner. */
const THANKS_MS = 4000

const field = 'w-full rounded-2xl bg-surface-2 px-4 py-3 text-[16px] placeholder:text-muted'

/**
 * Flag a card: what's wrong and how it should be said. Works offline (queued).
 * `noteId` can also be a drill clip's id (which spoken price or time sounded off) or that of a made-up sentence (Mix it up).
 */
export function FlagSheet({ noteId, cardKind, onClose }: { noteId: string | null; cardKind?: CardKind; onClose: () => void }) {
  const { deck } = useDeck()
  const note = deck && noteId ? getNote(deck, noteId) : undefined
  const drill = note ? undefined : deck?.drill?.prices.find((p) => p.id === noteId)
  const made = deck && noteId && !note ? findSentence(deck, noteId)?.sentence : undefined
  const { targetLang } = useFace()
  const t = useT('study').flag
  const { numbers } = useT('enapp')
  const { flagSentence } = useT('rest')
  const { reuse } = useT('open')
  const shown = deck && noteId ? shownOf(deck, noteId, cardKind) : undefined
  const [kind, setKind] = useState<FlagKind>('wrong')
  const [text, setText] = useState('')
  const [suggestion, setSuggestion] = useState('')
  const [state, setState] = useState<'editing' | 'sending' | 'sent' | 'failed'>('editing')

  // What he typed outlasts a tap beside the sheet: it's there again when he flags the same phrase. Sent, or for another
  // phrase, it starts empty.
  const about = useRef<string | null>(null)
  useEffect(() => {
    if (noteId ? noteId === about.current : state !== 'sent') return
    about.current = noteId
    setKind('wrong')
    setText('')
    setSuggestion('')
    setState('editing')
  }, [noteId, state])

  useEffect(() => {
    if (state !== 'sent') return
    const timer = setTimeout(onClose, THANKS_MS)
    return () => clearTimeout(timer)
  }, [state, onClose])

  const submit = async () => {
    if (!noteId) return
    setState('sending')
    // On a slow line he may be writing about another phrase by then.
    const done = (now: 'sent' | 'failed') => about.current === noteId && setState(now)
    try {
      await sendFlag({
        noteId,
        kind,
        text: text.trim() || undefined,
        suggestion: suggestion.trim() || undefined,
        shown: shown && shownText(shown),
        deckVersion: deck?.version,
        phone: thisPhoneAndApp(),
        ...(cardKind && cardKind !== 'listen' && cardKind !== 'say' && { cardKind }),
      })
      done('sent')
    } catch {
      done('failed')
    }
  }

  return (
    <Sheet open={noteId !== null} onClose={onClose} title={drill ? numbers.flag[drillSet(drill)] : made ? flagSentence : t.titleCard}>
      {state === 'sent' ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center animate-rise" role="status">
          <div className="flex size-14 items-center justify-center rounded-full bg-good-soft text-good">
            <Check size={28} strokeWidth={2.5} />
          </div>
          <div className="text-[17px] font-semibold">{t.thanks}</div>
          <p className="text-[14px] text-muted">{t.thanksBody}</p>
        </div>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          {shown && (
            <div className="rounded-2xl border border-line px-4 py-3">
              <div lang={targetLang} className="text-[16px] font-semibold text-accent">
                {shown.r}
              </div>
              <div className="text-[14px] text-muted khmer:text-[16px] khmer:text-fg">{shown.en}</div>
            </div>
          )}
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t.kindGroup}>
            {KINDS.map((k) => (
              <ToggleChip key={k.kind} type="button" role="radio" aria-checked={kind === k.kind} selected={kind === k.kind} onClick={() => setKind(k.kind)}>
                <span aria-hidden>{k.emoji}</span> {t.kinds[k.kind]}
              </ToggleChip>
            ))}
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-muted">{t.whatsOff}</span>
            <textarea
              rows={3}
              maxLength={2000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={drill ? numbers.flagHint : t.whatsOffHint}
              className={`${field} resize-none`}
            />
          </label>
          {/* English Daily asks how a Cambodian would put the meaning: a number has none to put. */}
          {!(drill && targetLang) && (
            <div className="flex flex-col gap-1.5">
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium text-muted">{t.howSay}</span>
                <input maxLength={500} value={suggestion} onChange={(e) => setSuggestion(e.target.value)} placeholder={t.howSayHint} aria-describedby="flag-reuse" className={field} />
              </label>
              <p id="flag-reuse" className="text-[13px] leading-snug text-muted">
                {reuse}
              </p>
            </div>
          )}
          <SentAlong />
          {state === 'failed' && <p role="alert" className="text-[14px] text-again">{t.failed}</p>}
          <Button type="submit" size="lg" block loading={state === 'sending'}>
            {t.send}
          </Button>
          {note && <AskFriend note={note} />}
        </form>
      )}
    </Sheet>
  )
}
