import { memo, type Ref } from 'react'
import { useArt } from '../lib/art'
import { cn } from '../lib/cn'

/**
 * Its size on top of a phrase that is shown whole (PhraseTop), by how high the screen is. The gap under it is the drawing's own
 * margin. On a phone held sideways the words and their sound take all there is.
 */
export const ART_ON_TOP = '-mb-1 size-28 short:size-24 tiny:size-16 low:size-12 low:landscape:hidden'

/**
 * A phrase's drawing. Decorative (the words next to it say the same), so hidden from screen
 * readers. Renders nothing when there's no drawing: give the row its space some other way if it
 * must not shift.
 *
 * Where it may appear (decisions/0011): next to an answer, in lists, and on the Say front beside
 * the English. Never on a listen, reply, scene, your-turn or conversation front, nor before the
 * answer in the level check: it shows the meaning. Only in the game Pictures are they the question,
 * all four without a word.
 */
export const Art = memo(function Art({ noteId, className, ref }: { noteId: string; className?: string; ref?: Ref<SVGSVGElement> }) {
  const { svg } = useArt(noteId)
  if (!svg) return null
  return (
    <svg
      ref={ref}
      viewBox="0 0 120 120"
      fill="none"
      stroke="var(--ink)"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      data-art={noteId}
      className={cn('shrink-0 select-none', className)}
      // Built from our own drawings and checked shape by shape (deck/art/load.mjs lint).
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
})
