import type { ReactNode } from 'react'
import { useT } from '../../lib/i18n'
import { OnceMore } from '../HearRow'
import { phraseKey, type EndPhrase } from '../study/endPicks'
import { useTapGuard, type Action } from '../ui/ActionBar'
import { Button } from '../ui/Button'
import { EndLayout, EndTitle } from '../ui/EndScreen'
import { useScrollToTop } from '../ui/useScrollToTop'
import { useBarKeys } from './useBarKeys'

/**
 * The end of a round, like the end of a study session: one line, what he missed (the first `max`; a tap
 * plays one), and what's next. The first action is the big button, the others are quiet. Usually
 * "Another round" and "Done".
 */
export function RoundEnd({
  title,
  sub,
  missed = [],
  max = 5,
  actions,
  children,
}: {
  /** "8 of 10" */
  title: string
  sub?: string
  missed?: EndPhrase[]
  max?: number
  actions: readonly [Action, ...Action[]]
  /** Between the line and what he missed (a warm-up's phrases to go and use). */
  children?: ReactNode
}) {
  const t = useT('play').round
  useScrollToTop()
  useBarKeys(actions[0])
  // The last answer was tapped right here: its second tap mustn't leave the screen unread.
  const tap = useTapGuard('end')
  const once = [...new Map(missed.map((p) => [phraseKey(p), p])).values()].slice(0, max)
  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-bg">
      <EndLayout
        actions={actions.map((a, i) => (
          <Button key={a.label} size={i ? 'md' : 'lg'} variant={i ? 'ghost' : 'primary'} block {...tap(a.run)}>
            {a.label}
          </Button>
        ))}
      >
        <EndTitle>{title}</EndTitle>
        {sub && <p className="mt-1.5 text-[15px] text-muted text-balance tabular-nums">{sub}</p>}
        {children}
        <OnceMore phrases={once} className="mt-6 short:mt-3" />
        <p className="mt-6 text-[13px] text-muted text-balance short:mt-3">{t.justForFun}</p>
      </EndLayout>
    </div>
  )
}
