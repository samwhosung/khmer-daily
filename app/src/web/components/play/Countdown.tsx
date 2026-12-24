import { useEffect, useRef, useState } from 'react'
import { useT } from '../../lib/i18n'

/** How long he has to answer in Comebacks. The first line of a round says it too (i18n/play.ts `fiveSeconds`). */
const SECONDS = 5

/**
 * The time he has to answer, as a thin bar running out; with reduced motion, the seconds in words.
 * `onAway`: a call or another app came in between, so the time shouldn't run out without him.
 */
export function Countdown({ onEnd, onAway }: { onEnd: () => void; onAway: () => void }) {
  const t = useT('play').comebacks
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [left, setLeft] = useState(SECONDS)
  const end = useRef(onEnd)
  const away = useRef(onAway)
  useEffect(() => {
    end.current = onEnd
    away.current = onAway
  })
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === 'hidden') away.current()
    }
    check() // the voice may have finished while he was already away
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])
  useEffect(() => {
    const timer = left ? setTimeout(() => setLeft(left - 1), 1000) : undefined
    if (!left) end.current()
    return () => clearTimeout(timer)
  }, [left])
  if (still) return <p className="text-[15px] text-muted tabular-nums">{t.secondsLeft(left)}</p>
  return (
    <div role="timer" aria-label={t.secondsLeft(left)} className="h-1 w-full max-w-40 overflow-hidden rounded-full bg-surface-2">
      <div className="h-full rounded-full bg-accent animate-drain" style={{ animationDuration: `${SECONDS}s` }} />
    </div>
  )
}
