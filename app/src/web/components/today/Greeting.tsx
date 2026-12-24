import { useEffect, useMemo, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { noteAudio, type Note } from '@shared/content'
import { useAudio } from '../../lib/audio'
import { cn } from '../../lib/cn'
import { useCourse, useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { openerFor } from '../../lib/openers'
import { useStudyData } from '../../lib/scheduler'
import { useSyncStatus } from '../../lib/sync'
import { formatDate } from '../ui/format'
import { SyncBadge } from './SyncBadge'

export type DayState = 'first' | 'todo' | 'done' | 'clear'

/**
 * The date, the quiet sync badge and a hello. The hello is a real opener for this time of day, once
 * he has met one ("nyam bai nov?" around noon, "Good evening"); until then a plain "Hello, Dara".
 */
export function Greeting({ name, state, waiting }: { name?: string; state: DayState; waiting: ReadonlySet<string> }) {
  const data = useStudyData()
  const opener = useMemo(
    () => (data ? openerFor(data.deck, data.states, data.settings, data.now, waiting) : null),
    [data, waiting],
  )
  // One line, always: where the date and the badge's words don't both fit, the second row is the date's, out of sight.
  const { status } = useSyncStatus()
  const words = status === 'offline' || status === 'error'
  return (
    <header className="pb-3 pt-3 sm:pt-8 low:pt-0">
      <div className={cn('-mr-2 flex min-h-11 items-center justify-between', words && 'h-11 flex-wrap-reverse content-end overflow-hidden')}>
        <p className={cn('text-[13px] font-medium text-muted', words && 'whitespace-nowrap')}>{formatDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <div className="ml-auto max-w-full">
          <SyncBadge />
        </div>
      </div>
      {opener ? <Opener key={opener.id} note={opener} /> : <Hello name={name} first={state === 'first'} />}
    </header>
  )
}

/**
 * The opener and its meaning. Tap to hear it; "Answer" says what to say back and shows it in the
 * same line, so the Start button below doesn't move.
 */
function Opener({ note }: { note: Note }) {
  const t = useT('today').greeting
  const { face, targetLang } = useFace()
  const [answered, setAnswered] = useState(false)
  const { reply } = note
  const answer = useAudio(reply?.audio ?? '')
  const line = useRef<HTMLDivElement>(null)
  // The Answer button is gone: its focus moves on to the answer.
  useEffect(() => {
    if (answered) line.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [answered])
  return (
    <>
      <h1 className="text-[28px] font-bold leading-tight tracking-tight">
        <Said text={note.r} lang={targetLang} file={noteAudio(note, 'listen').audio} className="text-accent" />
      </h1>
      <div ref={line} className="-mt-2 flex min-h-11 items-center gap-1 text-[15px] text-muted">
        {reply && answered ? (
          <>
            <Said text={reply.r} lang={targetLang} file={reply.audio} className="font-semibold text-fg animate-fade" />
            <p className="animate-fade khmer:text-[16px] khmer:text-fg">{face(reply).meaning}</p>
          </>
        ) : (
          <>
            <p className="khmer:text-[16px] khmer:text-fg">{face(note).meaning}</p>
            {reply && (
              <button
                type="button"
                onClick={() => {
                  setAnswered(true)
                  if (reply.audio) void answer.play()
                }}
                className="inline-flex h-11 shrink-0 items-center rounded-full px-2.5 font-semibold text-accent transition-colors hover:bg-accent-soft"
              >
                {t.answer}
              </button>
            )}
          </>
        )}
      </div>
    </>
  )
}

/** What's said (Khmer romanized), playing on tap. */
function Said({ text, lang, file, className }: { text: string; lang?: string; file?: string; className: string }) {
  const { playing, play } = useAudio(file ?? '')
  if (!file) return <span lang={lang} className={className}>{text}</span>
  return (
    <button type="button" lang={lang} onClick={() => void play()} className={`-mx-1 inline-flex min-h-11 items-center gap-2 rounded-xl px-1 text-left ${className}`}>
      {text}
      <Volume2 size={18} aria-hidden className={playing ? 'shrink-0 text-accent' : 'shrink-0 text-faint'} />
    </button>
  )
}

function Hello({ name, first }: { name?: string; first: boolean }) {
  const wave = useRef<HTMLSpanElement>(null)
  const t = useT('today').greeting
  const course = useCourse()

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    wave.current?.animate(
      [0, 16, -8, 16, -4, 10, 0].map((deg) => ({ transform: `rotate(${deg}deg)` })),
      { duration: 1200, delay: 300, easing: 'ease-in-out' },
    )
  }, [])

  return (
    <>
      <h1 lang={course === 'en' ? 'en' : undefined} className="text-[30px] font-bold leading-tight tracking-tight">
        <span className="text-accent">{t.hello}</span>
        {name ? `, ${name}` : ''}{' '}
        <span ref={wave} aria-hidden className="inline-block origin-[70%_80%]">
          👋
        </span>
      </h1>
      {first && <p className="mt-1 text-[15px] text-muted">{t.first}</p>}
    </>
  )
}
