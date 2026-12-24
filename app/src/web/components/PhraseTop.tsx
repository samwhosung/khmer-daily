// How a phrase looks wherever it's shown whole (decisions/0024): its drawing on top, its words, its sound. A card's answer side, a
// first look, its page, the first run, the warm-up of a set and the games all draw it with this, so it's the same everywhere.
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { useArt, useDrawingsSettled } from '../lib/art'
import { cn } from '../lib/cn'
import { useFace } from '../lib/course'
import { useT } from '../lib/i18n'
import { Art, ART_ON_TOP } from './Art'
import { Roman } from './RomanText'
import type { Piece } from './study/BuildUp'
import { PlayButton, SlowButton } from './ui/PlayButton'

/** A drawing lower than this says nothing any more. */
const LEAST = 40

/** The phrase's letters, and what they are where it would take three lines. */
export const PHRASE_SIZE = { size: 'text-[28px] low:text-[24px]', small: 'text-[24px] low:text-[21px]' }

/** Where an element starts in the scrolling page, counted from the page's top. An animation that moves it makes no difference. */
function topOf(el: HTMLElement, page: HTMLElement): number {
  let y = 0
  for (let e: Element | null = el; e instanceof HTMLElement && e !== page && page.contains(e); e = e.offsetParent) y += e.offsetTop
  return y
}

/** The same place, or where the first thing ends that the page would begin in the middle of: a line or a bubble cut in half looks broken. */
function notThrough(y: number, words: HTMLElement, page: HTMLElement): number {
  const above: [from: number, to: number][] = []
  for (let e: Element | null = words; e && e !== page; e = e.parentElement)
    for (let s = e.previousElementSibling; s; s = s.previousElementSibling) if (s instanceof HTMLElement) above.push([topOf(s, page), topOf(s, page) + s.offsetHeight])
  return Math.max(y, ...above.filter(([from, to]) => from < y && y < to).map(([, to]) => to))
}

/**
 * Its words and its sound have to be in sight, on every phone and with every size of text. Where the words are long, or a question
 * stands above them, the drawing gets lower, and leaves when there's nothing left of it. If that isn't enough, the page starts a
 * little lower: what's above his answer he has just read. Before paint, so nothing is seen to move. On a page that isn't a card's
 * (its `main` is as high as what's in it) there's always room.
 */
function useInSight(art: RefObject<SVGSVGElement | null>, words: RefObject<HTMLDivElement | null>, sound: RefObject<HTMLDivElement | null>, svg: unknown) {
  useLayoutEffect(() => {
    const page = words.current?.closest('main')
    if (!page) return
    const fit = () => {
      const [w, s] = [words.current, sound.current ?? words.current]
      if (!w || !s) return
      // What lies under the fade at the page's lower edge (MoreBelow) can hardly be seen.
      const fade = page.querySelector<HTMLElement>('[data-fade]')?.offsetHeight ?? 0
      const missing = () => Math.max(topOf(w, page) + w.offsetHeight, topOf(s, page) + s.offsetHeight) - (page.clientHeight - fade)
      const drawing = art.current
      if (drawing) {
        drawing.style.height = drawing.style.display = ''
        const more = missing()
        const left = drawing.getBoundingClientRect().height - more
        if (more > 0 && left < LEAST) drawing.style.display = 'none'
        else if (more > 0) drawing.style.height = `${left}px`
      }
      const lower = missing()
      if (lower > page.scrollTop) page.scrollTop = Math.min(notThrough(lower, w, page), topOf(w, page) - 8)
    }
    fit()
    // Also right after this, still before paint: when the screen has put a new card at its top.
    const seen = new ResizeObserver(fit)
    seen.observe(page)
    seen.observe(words.current!)
    return () => seen.disconnect()
  }, [art, words, sound, svg])
}

export function PhraseTop({
  drawing,
  r,
  accent,
  phrase,
  meaning,
  script,
  meaningFirst,
  audio,
  slow,
  theirs,
  under,
  piece,
}: {
  /** The note whose drawing goes with it. */
  drawing?: string
  r: string
  /** Only these of its words are in orange: [the first, how many]. */
  accent?: [number, number]
  /** The phrase, drawn in a way of its own (a phone number in its groups). */
  phrase?: ReactNode
  meaning: string
  /** In Khmer letters, right under the spelling. */
  script?: string | false
  /** Where the meaning is what he wants to know: he has just heard the phrase, or it's new. */
  meaningFirst?: boolean
  audio?: string
  slow?: string
  /** Somebody else has just said it: their voice is ink, orange is his. */
  theirs?: boolean
  /** Under the sound, on a row of its own: the play button has the same place with and without it. */
  under?: ReactNode
  /** While he builds it up: only the piece he's at is in orange, and the play button plays that. null: he could, but isn't. */
  piece?: Piece | null
}) {
  const { targetLang } = useFace()
  const { hear } = useT('phrases').note
  const { svg } = useArt(drawing ?? '')
  const settled = useDrawingsSettled()
  const art = useRef<SVGSVGElement>(null)
  const words = useRef<HTMLDivElement>(null)
  const sound = useRef<HTMLDivElement>(null)
  useInSight(art, words, sound, svg)
  const means = (
    <div className={cn('text-balance', meaningFirst ? 'text-[24px] font-semibold leading-snug low:text-[20px]' : 'py-1 text-[17px] text-muted khmer:py-0.5 khmer:text-[19px] khmer:text-fg low:py-px')}>
      {meaning}
    </div>
  )
  const of = (phrase: string) => phrase.split(' ').length
  return (
    <div className="flex w-full flex-col items-center gap-4 text-center tiny:gap-2.5">
      {/* Its place is kept while the drawings load, or the first phrase would jump. */}
      {drawing && (svg || settled ? <Art ref={art} noteId={drawing} className={ART_ON_TOP} /> : <span aria-hidden className={ART_ON_TOP} />)}
      {/* On a phone held sideways they stand beside each other: it's wide enough, and too low for both. */}
      <div className="flex w-full flex-col items-center gap-4 tiny:gap-2.5 low:landscape:flex-row low:landscape:justify-center low:landscape:gap-6">
        <div ref={words} className="flex flex-col items-center gap-1.5 low:gap-1">
          {meaningFirst && means}
          {phrase || <Roman r={r} lang={targetLang} accent={piece ? [of(r) - of(piece.r), of(piece.r)] : accent} pale={!!piece} {...PHRASE_SIZE} />}
          {script && (
            <div lang="km" className="text-[20px] text-muted low:text-[17px]">
              {script}
            </div>
          )}
          {!meaningFirst && means}
        </div>
        {audio && (
          // Beside the words there has to be room for the way to the next piece.
          <div className={cn('flex shrink-0 flex-col items-center gap-2', piece !== undefined && 'low:landscape:min-w-40 low:landscape:items-start')}>
            <div ref={sound} className="flex min-h-16 items-center gap-3 low:min-h-12">
              {/* The way to the next piece lies where "slow" is, so nothing moves. */}
              <div className="relative">
                <PlayButton src={piece?.audio ?? audio} size="lg" variant={theirs && !piece ? 'ink' : 'accent'} label={piece ? hear(piece.r) : undefined} />
                {piece && <div className="absolute inset-y-0 left-full flex w-max items-center pl-3">{piece.next}</div>}
              </div>
              {slow && <SlowButton src={slow} className={cn(piece && 'invisible')} />}
            </div>
            {under}
          </div>
        )}
      </div>
    </div>
  )
}
