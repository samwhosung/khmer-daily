// The line above a card's prompt (decisions/0010): part of the question, not a label. On an
// answer's Say front, what was said to him sits in a bubble under it.
import type { Cue } from '@shared/content'
import { useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { cn } from '../../lib/cn'
import { BubbleLabel } from '../Bubble'

/** Who's talking, where: one line, read as the start of the question. */
export function CueLine({ children, compact, left, className }: { children: string; compact?: boolean; left?: boolean; className?: string }) {
  return (
    <p data-cue className={cn('max-w-md text-balance leading-snug', left ? 'text-left' : 'text-center', compact ? 'text-[14px] text-muted' : 'text-[16px] text-fg', className)}>
      {children}
    </p>
  )
}

/** What someone said to him, as a speech bubble in ink (its meaning: he answers it). Quotation marks are for the one line he is to say. */
export function SaidBubble({ children, compact }: { children: string; compact?: boolean }) {
  const t = useT('study').faces
  return (
    <figure className={cn('max-w-sm rounded-[20px] rounded-bl-[4px] border-2 px-4 py-2 text-left', compact ? 'border-faint' : 'border-fg low:py-1')}>
      <figcaption className="low:sr-only">
        <BubbleLabel>{t.theySay}</BubbleLabel>
      </figcaption>
      <blockquote className={cn('leading-snug text-balance', compact ? 'text-[15px] text-muted' : 'text-[17px] low:text-[15px]')}>{children}</blockquote>
    </figure>
  )
}

/** A card side's cue: the line, then the bubble. `compact` on the answer side, under the question it was. `left`: over their bubble, which stands there. */
export function CardCue({ cue, compact, left, className }: { cue: Cue; compact?: boolean; left?: boolean; className?: string }) {
  const { face } = useFace()
  return (
    <div className={cn('flex flex-col gap-2', !left && 'items-center', className)}>
      {cue.line && <CueLine compact={compact} left={left}>{cue.line}</CueLine>}
      {cue.said && <SaidBubble compact={compact}>{face(cue.said).meaning}</SaidBubble>}
    </div>
  )
}
