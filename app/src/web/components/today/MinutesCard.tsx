import { SAY_LEVEL } from '@shared/content'
import { useT } from '../../lib/i18n'
import { IN_APP } from '../../lib/inApp'
import { inFirstDays, levelOf } from '../../lib/level'
import { choiceOf, CHOICES } from '../../lib/minutes'
import { useStudyData } from '../../lib/scheduler'
import { updateSettings } from '../../lib/settings'
import { Card } from '../ui/Card'
import { Segmented } from '../ui/Segmented'

/**
 * "How many minutes a day do you have?", on Today for the first three study days: not a step of the first
 * run, since here the start card above answers at once, and on day two he knows what 10 minutes feel like.
 * Then it lives in Settings. Only for someone who has minutes: whoever has a number of his own isn't asked.
 * Not inside Facebook's browser: he starts again elsewhere, and is asked there.
 */
export function MinutesCard() {
  const data = useStudyData()
  const t = useT('minutes')
  if (IN_APP || !data?.settings.minutesPerDay || !inFirstDays(data.log.events, data.settings, data.now)) return null
  const { minutes, month, saying } = choiceOf(data.settings.minutesPerDay)
  return (
    <Card role="region" aria-labelledby="minutes-title" className="mt-3 px-4 pb-3.5 pt-3.5">
      <h2 id="minutes-title" className="text-[16px] font-semibold text-balance">
        {t.question}
      </h2>
      <Segmented
        label={t.question}
        className="mt-2.5 w-full max-[319px]:[&>button]:px-1.5" // all four in one row at large text too
        value={`${minutes}`}
        options={CHOICES.map((c) => ({ value: `${c.minutes}`, label: c.minutes }))}
        onChange={(v) => updateSettings({ minutesPerDay: Number(v) })}
      />
      <p aria-live="polite" className="mt-2 text-[14px] text-muted">
        {t.brings(minutes, levelOf(data.settings) === SAY_LEVEL ? saying : month)}
      </p>
    </Card>
  )
}
