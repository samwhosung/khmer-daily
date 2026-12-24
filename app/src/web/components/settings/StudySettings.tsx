import { useState } from 'react'
import { DEFAULT_SETTINGS } from '@shared/api'
import { ChevronRight } from 'lucide-react'
import { useCourse } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { levelOf, levelOptions } from '../../lib/level'
import { useSettings } from '../../lib/settings'
import { LevelSheet } from '../level/LevelSheet'
import { AboutYouRows } from './AboutYouRows'
import { AmountRows } from './AmountRows'
import { Group, Row, StepperRow, SwitchRow } from './Group'

/**
 * Only the knobs a beginner needs. Max reviews, retention and the day boundary still exist
 * (and sync), but stay at their defaults: they aren't worth the screen space.
 */
export function StudySettings() {
  const [s, update] = useSettings()
  const t = useT('settings').study
  const course = useCourse()
  const [picking, setPicking] = useState(false)
  const options = levelOptions(course)
  // Nothing for someone who was never asked: after two months "New to Khmer" reads like a verdict.
  const level = s.levels?.[course] === undefined ? undefined : (options.find((l) => l.level === levelOf(s)) ?? options[0])
  return (
    <Group title={t.title} note={t.note}>
      <AboutYouRows />
      <button type="button" onClick={() => setPicking(true)} className="block w-full text-left transition-colors hover:bg-surface-2/60">
        <Row label={t.level} hint={level && `${level.emoji} ${level.title}`}>
          <ChevronRight size={18} className="text-muted" aria-hidden />
        </Row>
      </button>
      <LevelSheet open={picking} onClose={() => setPicking(false)} />
      <AmountRows />
      <StepperRow
        label={t.practicePerDay}
        hint={t.practiceHint}
        value={s.practicePerDay ?? DEFAULT_SETTINGS.practicePerDay ?? 0}
        onChange={(v) => update({ practicePerDay: v })}
        step={1}
        min={0}
        max={10}
      />
      <SwitchRow label={t.autoplay} checked={s.autoplay} onChange={(v) => update({ autoplay: v })} />
      <SwitchRow
        label={t.spelling}
        hint={t.spellingHint}
        checked={s.showRomanizationOnListen}
        onChange={(v) => update({ showRomanizationOnListen: v })}
      />
      {/* The English course has no Khmer script to show and no adult phrases. */}
      {course !== 'en' && (
        <>
          <SwitchRow label={t.script} hint={t.scriptHint} checked={s.showKhmerScript} onChange={(v) => update({ showKhmerScript: v })} />
          <SwitchRow label={t.adult} hint={t.adultHint} checked={s.adult === true} onChange={(v) => update({ adult: v })} />
        </>
      )}
    </Group>
  )
}
