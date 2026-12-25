// The head of every card (decisions/0024): one colored field, always in the same place, with a sign, a verb and one line. It says
// what he has to do before he reads anything else, and shows it when that changes. Three tones, by whose words count:
//   theirs (gray): understand them.  given (pale orange): say exactly this.
//   own (solid orange): your own words, so don't translate. Only here, so that it means something.
import type { ReactNode } from 'react'
import { isDialogue, type CardKind, type Note } from '@shared/content'
import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'
import type { Strings } from '../../lib/i18n'
import type { TurnStep } from '../../lib/studySession'

export type Task = keyof Strings<'cards'>['tasks']
export type Tone = 'theirs' | 'given' | 'own'

const TONE: Record<Task, Tone> = {
  listen: 'theirs',
  talk: 'theirs',
  say: 'given',
  reply: 'own',
  scene: 'own',
  theirTurn: 'theirs',
  turnEnd: 'theirs',
  turn: 'own',
  turnSay: 'own',
  turnShown: 'given',
  look: 'given',
  lookAgain: 'given',
}

/** What a card asks. In a conversation with a part for him it follows `step`: they talk, his turn, his line, how they end it. */
export function taskOf(note: Note, kind: CardKind, step?: TurnStep | null): Task {
  if (kind === 'listen') return isDialogue(note) ? 'talk' : 'listen'
  if (kind !== 'turn' || !isDialogue(note)) return kind
  if (step?.mode === 'done') return 'turn'
  if (step?.mode === 'model') return 'turnShown'
  const rest = note.lines.slice(step?.at ?? 0)
  if (!rest[0].you) return rest.some((l) => l.you) ? 'theirTurn' : 'turnEnd'
  return rest[0].cue ? 'turn' : 'turnSay'
}

// ---------------------------------------------------------------- the signs

/** The speech bubble of the drawings, its corner at the left: somebody else's. Mirrored it's his. */
const BUBBLE = 'M11 8H45a7 7 0 0 1 7 7V33a7 7 0 0 1-7 7H25L13 50V40H11a7 7 0 0 1-7-7V15a7 7 0 0 1 7-7Z'
const Theirs = ({ w = 4.5 }: { w?: number }) => <path d={BUBBLE} stroke="var(--kd-fg)" strokeWidth={w} />
const Yours = () => <path d={BUBBLE} transform="translate(56 0) scale(-1 1)" fill="var(--kd-mark)" stroke="var(--kd-mark)" strokeWidth="4.5" />

/** A sound in their bubble. */
const Heard = () => (
  <>
    <Theirs />
    <path d="M18 21v6M28 16v16M38 21v6" stroke="var(--kd-fg)" strokeWidth="4.5" />
  </>
)
/** A conversation line by line, his the one that stands out. */
const Lines = () => (
  <>
    <path d="M7 8H31M7 50H27" stroke="var(--kd-fg)" strokeWidth="7" opacity=".6" />
    <path d="M22 20H48a3 3 0 0 1 3 3V42L43 35H22a3 3 0 0 1-3-3V23a3 3 0 0 1 3-3Z" fill="var(--kd-mark)" stroke="var(--kd-mark)" strokeWidth="6" />
  </>
)

/** A star. */
const New = () => <path d="M28 7l5.5 15.5L49 28l-15.5 5.5L28 49l-5.5-15.5L7 28l15.5-5.5z" fill="var(--kd-mark)" stroke="var(--kd-mark)" strokeWidth="4" />

const SIGN: Record<Task, () => ReactNode> = {
  listen: Heard,
  talk: Heard,
  theirTurn: Heard,
  turnEnd: Heard,
  /** Quotation marks in his bubble: exactly these words. */
  say: () => (
    <>
      <Yours />
      <path d="M19 30V23.5c0-3.5 1.6-5.5 4.5-6.5M31.5 30V23.5c0-3.5 1.600-5.5 4.5-6.5M19 28.5h3.5M31.5 28.5H35" stroke="var(--kd-field)" strokeWidth="4.5" />
    </>
  ),
  /** Theirs, and his after it. */
  reply: () => (
    <>
      <g transform="translate(-2 -3) scale(.64)">
        <Theirs w={7} />
      </g>
      <g transform="translate(17 15) scale(.7)">
        <Yours />
      </g>
    </>
  ),
  /** His, with nothing said yet. */
  scene: () => (
    <>
      <Yours />
      <g fill="var(--kd-field)">
        <circle cx="17" cy="24" r="3.2" />
        <circle cx="28" cy="24" r="3.2" />
        <circle cx="39" cy="24" r="3.2" />
      </g>
    </>
  ),
  turn: Lines,
  turnSay: Lines,
  turnShown: Lines,
  look: New,
  lookAgain: New,
}

export function TaskSign({ task, className }: { task: Task; className?: string }) {
  const Sign = SIGN[task]
  return (
    <svg viewBox="0 0 56 56" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={cn('shrink-0', className)}>
      <Sign />
    </svg>
  )
}

// ---------------------------------------------------------------- the head

/** The middle of the screen's own top row (how far he is): on a phone held sideways the answer side's head stands there, see TaskHead. */
export const HEAD_MIDDLE = 'low:landscape:group-data-one-row/head:opacity-0'

/**
 * `children`: the screen's own top row (close, undo, progress), part of the field. On the answer side (`answered`) the
 * head is one quiet row in the same corner: what was asked; on a phone held sideways it's in the middle of the top row, as the
 * answer needs all the height there is. Screen readers get the task from the card's heading
 * (SideHeading), so this is hidden from them. No task, as for a moment between two cards: just the row, in the same place, so
 * that it stays the same row and its progress bar can glide on. `words`: in place of the task's own, over something that is no phrase. `tone`: that row's, in a game with a question of its own.
 */
export function TaskHead({ task, tone: rowTone, answered = false, words, children }: { task: Task | null; tone?: Tone; answered?: boolean; words?: { verb: string; back: string }; children: ReactNode }) {
  const tasks = useT('cards').tasks
  if (!task)
    return (
      <div data-tone={rowTone} className="task-head relative z-10 shrink-0">
        {children}
      </div>
    )
  const { verb, line, back } = { ...tasks[task], ...words }
  const tone = answered && TONE[task] === 'own' ? 'given' : TONE[task]
  // A first look shows everything at once: it's the answer side with a front's head, small where there's little room.
  const look = task === 'look' || task === 'lookAgain'
  const oneRow = answered || look
  return (
    <div data-task={task} data-tone={tone} data-one-row={oneRow || undefined} className="group/head task-head relative z-10 shrink-0">
      {children}
      <div
        aria-hidden
        key={`${task}${answered}`}
        className={cn('mx-auto w-full max-w-xl animate-fade', oneRow && 'low:landscape:pointer-events-none low:landscape:absolute low:landscape:inset-x-0 low:landscape:bottom-0 low:landscape:max-w-md')}
      >
        {answered ? (
          <div className="flex min-h-9 items-center gap-2.5 px-5 pb-2 text-[16px] font-semibold leading-tight low:text-[15px] low:landscape:h-12 low:landscape:justify-center low:landscape:pb-0">
            <TaskSign task={task} className="size-6" />
            {back}
          </div>
        ) : (
          <div
            className={cn(
              'flex min-h-19 items-center gap-3.5 px-5 pb-2.5 short:min-h-17 tiny:gap-3 tiny:px-4 tiny:pb-2 max-[239px]:gap-2 max-[239px]:px-3',
              look ? 'tiny:min-h-10 low:landscape:h-12 low:landscape:justify-center low:landscape:pb-0' : 'tiny:min-h-15 low:min-h-12',
            )}
          >
            <TaskSign task={task} className={cn('size-12', look ? 'tiny:size-6' : 'tiny:size-10 low:size-9')} />
            <div className="min-w-0">
              <div
                className={cn(
                  'text-[30px] font-bold leading-[1.1] tracking-tight task-verb max-[239px]:text-[19px]',
                  look ? 'tiny:text-[18px]' : 'tiny:text-[26px] low:text-[22px]',
                )}
              >
                {verb}
              </div>
              <div className={cn('mt-0.5 text-[15px] leading-snug', look ? 'tiny:hidden' : 'low:hidden')}>{line}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/** The same sign and question in one line, for a screen with a title of its own (the first run). */
export function TaskLine({ task, className }: { task: Task; className?: string }) {
  const { back } = useT('cards').tasks[task]
  return (
    <p data-task={task} data-tone={TONE[task]} className={cn('task-head flex items-center gap-2 rounded-full py-1.5 pl-3 pr-4 text-[16px] font-semibold leading-tight', className)}>
      <TaskSign task={task} className="size-6" />
      {back}
    </p>
  )
}
