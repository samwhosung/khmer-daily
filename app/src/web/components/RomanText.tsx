import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Volume2 } from 'lucide-react'
import type { Segment } from '@shared/content'
import { useAudio } from '../lib/audio'
import { cn } from '../lib/cn'
import { useT } from '../lib/i18n'

/**
 * A phrase as the learner reads it, shown big. Lines break only between words, never at a hyphen
 * ("teuk-" / "kok" would read as two words); a single word wider than the line still may. With
 * `small`, a phrase that would take three lines at `size` gets that size instead. With `accent`
 * ([first word, how many]) only those words are in the accent color; with `pale` the others step back.
 */
export function Roman({
  r,
  lang,
  size,
  small,
  accent,
  pale,
  className,
}: {
  r: string
  lang?: string
  size: string
  small?: string
  accent?: [number, number]
  pale?: boolean
  className?: string
}) {
  const el = useRef<HTMLDivElement>(null)
  const [tooLong, setTooLong] = useState<string | null>(null)
  const long = tooLong === r
  // Measured before paint, at the big size.
  useLayoutEffect(() => {
    const d = el.current
    if (!small || !d || long) return
    if (d.offsetHeight > 2.5 * parseFloat(getComputedStyle(d).lineHeight)) setTooLong(r)
  }, [r, small, long])
  const words = r.split(' ')
  const accented = (i: number) => accent && i >= accent[0] && i < accent[0] + accent[1]
  return (
    <div ref={el} lang={lang} className={cn(long ? small : size, 'text-balance font-bold leading-tight tracking-tight', !accent && 'text-accent', className)}>
      {words.length < 2
        ? r
        : words.map((w, i) => (
            <Fragment key={i}>
              {i > 0 && ' '}
              <span className={cn('inline-block max-w-full', accented(i) ? 'text-accent' : pale && 'text-muted/70')}>{w}</span>
            </Fragment>
          ))}
    </div>
  )
}

/** Romanization inside running text: like Roman, a line never breaks at a hyphen. `end` stays with the last word. */
export function WholeWords({ r, end }: { r: string; end?: ReactNode }) {
  const words = r.split(' ')
  return words.map((w, i) => (
    <Fragment key={i}>
      {i > 0 && ' '}
      <span className="whitespace-nowrap">
        {w}
        {i === words.length - 1 && end}
      </span>
    </Fragment>
  ))
}

/** For a KhmerBit with a line to itself: one line of text, but it takes taps like a button. */
export const LINE_44 = 'relative before:absolute before:inset-x-0 before:-inset-y-2.5'

/** The language being learned inside running text (a reply, a note): Khmer as its romanization; tap to hear it. */
export function KhmerBit({ r, audio, lang, className }: { r: string; audio?: string; lang?: string; className?: string }) {
  const { playing, play } = useAudio(audio ?? '')
  const t = useT('phrases').note
  if (!audio)
    return (
      <b lang={lang} className="font-semibold text-accent">
        <WholeWords r={r} />
      </b>
    )
  return (
    <button
      type="button"
      lang={lang}
      onClick={() => void play()}
      aria-label={t.hear(r)}
      className={cn(
        '-mx-1 inline whitespace-normal rounded-md px-1 text-left font-semibold text-accent box-decoration-clone transition-colors hover:bg-accent-soft',
        playing && 'bg-accent-soft',
        className,
      )}
    >
      <WholeWords r={r} end={<Volume2 aria-hidden size={14} strokeWidth={2.25} className={cn('ml-1 inline-block align-[-0.1em]', !playing && 'opacity-60')} />} />
    </button>
  )
}

/** Rich text where Khmer shows as romanization (and English as itself) that you can tap to hear. */
export function RomanText({ segments }: { segments: Segment[] }) {
  return (
    <>
      {segments.map((s, i) => {
        const bit = 'km' in s ? <KhmerBit r={s.r} audio={s.audio} /> : 'en' in s ? <KhmerBit r={s.en} audio={s.audio} lang="en" /> : null
        if (!bit) return <span key={i}>{textAt(segments, i)[1]}</span>
        // A line may end at a button, even before a comma: what touches the word stays with it.
        return (
          <span key={i} className="whitespace-nowrap">
            {textAt(segments, i - 1)[2]}
            {bit}
            {textAt(segments, i + 1)[0]}
          </span>
        )
      })}
    </>
  )
}

/** Plain text in three pieces: what closes the word before it (", " without the space), the rest, and what opens the word after it. */
export function textAt(segments: Segment[], i: number): [closes: string, text: string, opens: string] {
  const s = segments[i]
  if (!s || !('t' in s)) return ['', '', '']
  const closes = (i > 0 && /^[,.;:!?)”’"…។៕៖ៗ]+/.exec(s.t)?.[0]) || ''
  const rest = s.t.slice(closes.length)
  const opens = (i < segments.length - 1 && /[(“‘"]+$/.exec(rest)?.[0]) || ''
  return [closes, rest.slice(0, rest.length - opens.length), opens]
}
