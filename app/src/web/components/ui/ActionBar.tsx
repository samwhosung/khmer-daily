import { useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import { cn } from '../../lib/cn'

/** What a button does. */
export interface Action {
  label: string
  run: () => void
}

/** One of the two answers. */
export interface Answer extends Action {
  tone: 'again' | 'good'
  /** The honest answer after a hint: ringed, and Space's. */
  marked?: boolean
}

const TONES: Record<Answer['tone'], string> = { again: 'bg-again-soft text-again', good: 'bg-good-soft text-good' }

/**
 * Taps this soon after a button changed were meant for the one before it: the second tap of a
 * double tap on "Show the meaning" must not rate the card unread. Long enough for a double tap, too
 * short to notice.
 */
export const SETTLE_MS = 350

/** Whether what's `offer`ed has been there for SETTLE_MS. */
export function useSettled(offer: string): boolean {
  const [settled, setSettled] = useState<string | null>(null)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(offer), SETTLE_MS)
    return () => clearTimeout(timer)
  }, [offer])
  return settled === offer
}

/** The tap guard: props for a button that ignores taps until what's `offer`ed has settled. */
export function useTapGuard(offer: string) {
  const settling = !useSettled(offer)
  // aria-disabled rather than disabled: the keyboard (a click with detail 0) isn't slowed down.
  return (run: () => void) => ({
    'aria-disabled': settling || undefined,
    onClick: (e: MouseEvent) => {
      if (!settling || e.detail === 0) run()
    },
  })
}

/** Keyboard hint, only where there's a keyboard (fine pointer). */
const Key = ({ children }: { children: ReactNode }) => (
  <kbd className="pointer-events-none absolute right-2 top-1.5 hidden font-sans text-[10px] font-semibold opacity-50 pointer-fine:block">{children}</kbd>
)

/**
 * The thumb zone: one big button, or two answers side by side. The same height either way, and
 * with nothing to offer yet, so nothing jumps. Lower on a phone turned sideways, where the card needs the room.
 */
export function ActionBar({
  step,
  big,
  answers,
  answersLabel,
  children,
}: {
  /** Changes with everything new on screen: taps meant for the step before don't count (SETTLE_MS). */
  step: string | number | undefined
  big?: Action | null
  /** Instead of the big button: keys 1 and 2. */
  answers?: readonly [Answer, Answer] | null
  /** What the two answers answer, for screen readers. */
  answersLabel?: string
  /** Floats above the bar (a toast). */
  children?: ReactNode
}) {
  const tap = useTapGuard(`${step}:${answers ? 'answers' : big?.label}`)
  return (
    <footer className="relative shrink-0 bg-bg pb-safe">
      {children}
      <div className={cn('mx-auto max-w-2xl px-3 pb-3 pt-2 sm:pb-6 low:pb-2', !answers && !big && 'low:landscape:hidden')}>
        {answers ? (
          <div className="grid grid-cols-2 gap-2 animate-fade" role="group" aria-label={answersLabel}>
            {answers.map((a, i) => (
              <button
                key={a.tone}
                type="button"
                {...tap(a.run)}
                className={cn(
                  'relative flex h-16 low:landscape:h-12 items-center justify-center rounded-2xl px-2 text-center text-[17px] font-semibold leading-tight select-none',
                  'transition-[transform,filter] duration-150 hover:brightness-[0.97] active:scale-[0.96]',
                  TONES[a.tone],
                  a.marked && 'ring-2 ring-current ring-offset-2 ring-offset-bg',
                )}
              >
                {a.label}
                <Key>{a.marked ? 'Space' : i + 1}</Key>
              </button>
            ))}
          </div>
        ) : big ? (
          // Quiet: what stands out on the screen is what he has to do, and this only says what comes after. The outline makes it a
          // button all the same: pale alone it looked switched off in daylight.
          <button
            type="button"
            {...tap(big.run)}
            className="relative flex h-16 low:landscape:h-12 w-full items-center justify-center rounded-2xl border-[1.5px] border-muted/70 bg-press px-2 text-[17px] font-semibold leading-tight text-fg select-none transition-[filter,transform] duration-150 hover:brightness-[0.97] active:scale-[0.98]"
          >
            {big.label}
            <Key>Space</Key>
          </button>
        ) : (
          <div className="h-16 low:landscape:h-12" aria-hidden />
        )}
      </div>
    </footer>
  )
}
