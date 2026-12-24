import { cn } from '../../lib/cn'
import type { Knowledge } from '../../lib/knowledge'

/** Empty = not started, left half = started, full = known well; tricky ones have the right half, in the "again" color (red and green look the same to some). The words next to it (or for screen readers) say the same. */
export function KnowledgeDot({ knowledge, className }: { knowledge: Knowledge; className?: string }) {
  return (
    <svg
      viewBox="0 0 12 12"
      aria-hidden
      data-knowledge={knowledge}
      className={cn('size-3 shrink-0', knowledge === 'tricky' ? 'text-again' : knowledge === 'new' ? 'text-muted/70' : 'text-good', className)}
    >
      <circle cx="6" cy="6" r="4.9" fill="none" stroke="currentColor" strokeWidth="1.7" />
      {knowledge === 'known' && <circle cx="6" cy="6" r="5" fill="currentColor" />}
      {knowledge === 'learning' && <path d="M6 1a5 5 0 0 0 0 10z" fill="currentColor" />}
      {knowledge === 'tricky' && <path d="M6 1a5 5 0 0 1 0 10z" fill="currentColor" />}
    </svg>
  )
}
