import { useT } from '../../lib/i18n'
import { choiceOf, CHOICES } from '../../lib/minutes'
import { useSettings } from '../../lib/settings'
import { Segmented } from '../ui/Segmented'
import { StepperRow } from './Group'

/** How much a day: minutes (decisions/0019) or, with those off, a fixed number of new cards. Each keeps its value while the other is on. */
export function AmountRows() {
  const [s, update] = useSettings()
  const t = useT('minutes').settings
  const newPerDay = useT('settings').study.newPerDay
  const minutes = s.minutesPerDay ? choiceOf(s.minutesPerDay).minutes : 0
  return (
    <>
      {/* Its hint gets the full width, like "Your yes" above. */}
      <div className="px-4 py-2.5">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="text-[16px]">{t.label}</span>
          <Segmented
            label={t.label}
            className="w-full [&>button]:px-[14px] max-[319px]:[&>button]:px-1.5" // fixed: five of them fit at large text too
            value={`${minutes}`}
            options={[...CHOICES.map((c) => ({ value: `${c.minutes}`, label: `${c.minutes}` })), { value: '0', label: t.off }]}
            onChange={(v) => update({ minutesPerDay: Number(v) })}
          />
        </div>
        <p className="mt-1 text-[13px] text-muted">{minutes ? t.hint : t.hintOff}</p>
      </div>
      {!minutes && <StepperRow label={newPerDay} value={s.newPerDay} onChange={(v) => update({ newPerDay: v })} step={1} min={0} max={50} />}
    </>
  )
}
