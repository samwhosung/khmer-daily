// "Build it up": a long phrase in growing pieces from its end, each heard and said before the next.
import { useState, type ReactNode } from 'react'
import { Layers, X } from 'lucide-react'
import type { Note } from '@shared/content'
import { playAudio } from '../../lib/audio'
import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'
import { Button } from '../ui/Button'
import { TAP_44 } from '../ui/PlayButton'

export interface BuildStep {
  r: string
  audio: string
}

/** The step he's at, always the last words of the phrase, and the button that takes him on. */
export interface Piece extends BuildStep {
  next: ReactNode
}

/** The pieces, then the whole phrase in the voice he copies; none for a phrase without pieces. */
export function buildSteps(note: Note): BuildStep[] {
  if (!note.chunks?.length) return []
  return [...note.chunks.map(({ r, audio }) => ({ r, audio })), { r: note.r, audio: note.sayAudio ?? note.audio }]
}

/**
 * The button that opens and closes it, and the piece he's at (null while it's closed), which PhraseTop shows in the phrase itself.
 * Neither for a phrase without pieces. `strong` points at it: he keeps missing this phrase. `inBubble`: it stands in his own orange bubble.
 */
export function useBuildUp(note: Note | undefined, { strong, inBubble }: { strong?: boolean; inBubble?: boolean } = {}): { button?: ReactNode; piece?: Piece | null } {
  const t = useT('study').faces
  const c = useT('common')
  /** The step he's at, while it's open. */
  const [at, setAt] = useState<number | null>(null)
  const steps = note ? buildSteps(note) : []
  if (!steps.length) return {}
  const open = at !== null
  const go = (to: number | null) => {
    setAt(to)
    if (to !== null) void playAudio(steps[to].audio)
  }
  const last = at === steps.length - 1
  const Icon = open ? X : Layers
  return {
    button: (
      <button
        type="button"
        aria-pressed={open}
        onClick={() => go(open ? null : 0)}
        className={cn(
          TAP_44,
          'inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium transition-colors',
          (strong || open) && !inBubble ? 'bg-accent-soft' : 'bg-surface-2',
          strong || open ? 'text-accent' : 'text-muted hover:text-fg',
        )}
      >
        <Icon aria-hidden size={15} /> {t.buildUp}
      </button>
    ),
    piece: open
      ? {
          ...steps[at],
          next: (
            <Button autoFocus className="whitespace-nowrap" onClick={() => go(last ? null : at + 1)}>
              {last ? c.done : t.nextPiece}
            </Button>
          ),
        }
      : null,
  }
}
