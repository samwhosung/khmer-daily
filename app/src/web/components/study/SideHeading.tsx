import type { ReactNode } from 'react'
import { isDialogue, isPracticeKind, type CardKind, type Note } from '@shared/content'
import { useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import type { TurnStep } from '../../lib/studySession'
import { taskOf } from './TaskHead'
import { useFocusFirst } from '../ui/useFocusFirst'

/**
 * For screen readers: what this side of a card says first. It takes the focus when it comes up, so the
 * answer and the next card are read out; before, the focus was on a button that had just gone. Nothing
 * to see. Mount a new one (`key`) for each side; its parent is `relative`, so the arrow keys scroll there.
 */
export function SideHeading({ children }: { children: ReactNode }) {
  return (
    <h1 ref={useFocusFirst()} tabIndex={-1} className="sr-only outline-none">
      {children}
    </h1>
  )
}

/** A pause after it, also when it has no full stop of its own. */
export const stop = (s: string) => (/[.?!…។៕]$/.test(s) ? s : `${s}.`)

/** What to do, then the question. Never the answer: a phrase that's played isn't spelled out. */
export function SaidFront({ note, kind, step }: { note: Note; kind: CardKind; step?: TurnStep | null }) {
  const { tasks } = useT('cards')
  const { face } = useFace()
  // The words of the head (TaskHead), which is hidden from screen readers.
  const { verb, line, back } = tasks[taskOf(note, kind, step)]
  if (kind === 'say') return `${stop(back)} ${face(note).meaning}`
  // A conversation he opens himself, or comes back to on his turn: what he wants to say there.
  const turn = kind === 'turn' && isDialogue(note) && (!step || step.mode === 'yours' || step.mode === 'idle') ? note.lines[step?.at ?? 0] : null
  return [verb, line, kind === 'scene' && note.scene, turn?.you && (turn.cue ?? face(turn).meaning)].filter(Boolean).map((s) => stop(s as string)).join(' ')
}

/**
 * The answer: the phrase and what it means. On a reply card his reply, for a conversation what it's about, and what
 * "Got it" means there. `look`: he has never answered it, so it says first that it's new, or seen once.
 */
export function SaidBack({ note, kind, look }: { note: Note; kind: CardKind; look?: 'look' | 'lookAgain' | false }) {
  const { tasks } = useT('cards')
  const { face, targetLang } = useFace()
  const said = (kind === 'reply' && note.reply) || note
  const { meaning } = face(said)
  // Where more than one answer is right: what he asks himself before he says "Got it", as the head does. A first look asks nothing.
  const judge = !look && (isDialogue(note) || isPracticeKind(kind)) && tasks[taskOf(note, kind)].back
  const phrase = !isDialogue(note) && <span lang={targetLang}>{stop(said.r)}</span>
  if (look)
    return (
      <>
        {stop(tasks[look].verb)} {stop(meaning)} {phrase}
      </>
    )
  return (
    <>
      {phrase} {judge ? `${stop(meaning)} ${judge}` : meaning}
    </>
  )
}
