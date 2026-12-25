import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useT } from '../../lib/i18n'
import { ActionBar, type Action, type Answer } from '../ui/ActionBar'
import { HEAD_MIDDLE, TaskHead, type Task, type Tone } from '../study/TaskHead'
import { IconButton } from '../ui/IconButton'
import { cn } from '../../lib/cn'
import { MoreBelow } from '../ui/MoreBelow'
import { useBarKeys } from './useBarKeys'

/**
 * The shell of every practice game: how far along, a way out that never asks, the question in the
 * middle (its answer starts at the top, so that its sound has one place), and at the thumb the one big
 * button or the two answers, all exactly where the study screen has them.
 *
 * `step` names what's being asked (the item's place in the round, say): a new one fades in, and taps
 * meant for the one before don't count. Showing the answer isn't a new step, but it starts at the top too.
 * Each game puts a SideHeading into both, so a screen reader reads them.
 */
export function Round({
  name,
  step,
  done,
  of,
  onClose,
  big,
  answers,
  answersLabel,
  covered,
  corner,
  task,
  tone,
  words,
  answered,
  children,
}: {
  /** The game's name: on top, with how many there are, and for screen readers. */
  name: string
  step: string | number
  /** Items finished, out of how many. */
  done: number
  of: number
  onClose: () => void
  /** The big button; Space or Enter. Null keeps its place empty. */
  big?: Action | null
  /** The two answers instead (twoAnswers); 1 and 2. */
  answers?: readonly [Answer, Answer] | null
  /** What they answer, for screen readers. Default "How did it go?". */
  answersLabel?: string
  /** A sheet is open over it: the keys are the sheet's. */
  covered?: boolean
  /** In the corner opposite the way out. */
  corner?: ReactNode
  /** What's asked, where it's something a study card asks too: the same head as there (decisions/0024). `answered`: on its answer side. */
  task?: Task | null
  /** Where the game has a question of its own: whose words count (TaskHead). */
  tone?: Tone
  /** Over a number, which is no phrase (TaskHead). */
  words?: { verb: string; back: string }
  answered?: boolean
  children: ReactNode
}) {
  const t = useT('play').round
  const c = useT('common')
  const main = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (main.current) main.current.scrollTop = 0
  }, [step, answered])
  useBarKeys(big, answers, covered)
  const whole = answered || task === 'look'
  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-bg" role="region" aria-label={name}>
      <TaskHead task={task ?? null} tone={tone} answered={answered} words={words}>
      <header className="shrink-0 pt-safe">
        <div className="h-[3px] bg-surface-2" role="progressbar" aria-label={t.progress} aria-valuemin={0} aria-valuemax={of} aria-valuenow={done}>
          <div className="h-full rounded-r-full bg-accent transition-[width] duration-300 ease-out" style={{ width: `${of ? (100 * done) / of : 0}%` }} />
        </div>
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-1 px-2">
          <IconButton label={c.close} onClick={onClose}>
            <X size={22} />
          </IconButton>
          <div className={cn('min-w-0 flex-1 text-center text-[13px] text-muted tabular-nums', HEAD_MIDDLE)}>
            <span className="font-semibold text-fg">{name}</span>
            {of > 1 && <> <span className="whitespace-nowrap">· {done + 1} / {of}</span></>}
          </div>
          {/* Its place is kept, so the name stays in the middle. */}
          {corner || <span aria-hidden className="size-11" />}
        </div>
      </header>
      </TaskHead>
      <main ref={main} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div key={step} className={cn('mx-auto flex min-h-full max-w-xl flex-col items-center px-5 pb-8 pt-6 animate-fade tiny:pt-4', !whole && 'justify-center')}>
          {children}
        </div>
        <MoreBelow />
      </main>
      <ActionBar step={step} big={big} answers={answers} answersLabel={answersLabel ?? t.howDidItGo} />
    </div>
  )
}

/** "Not yet" and "I had it" (or other words for them), for Round's `answers`. */
export function useTwoAnswers(onAnswer: (had: boolean) => void, had?: string, notYet?: string): readonly [Answer, Answer] {
  const t = useT('play').round
  return [
    { label: notYet ?? t.notYet, tone: 'again', run: () => onAnswer(false) },
    { label: had ?? t.hadIt, tone: 'good', run: () => onAnswer(true) },
  ]
}
