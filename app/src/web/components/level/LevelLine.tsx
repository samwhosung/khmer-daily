import { useState } from 'react'
import { APP_COURSE } from '../../lib/app'
import { useT } from '../../lib/i18n'
import { inFirstDays, levelOf, levelOptions } from '../../lib/level'
import { useStudyData } from '../../lib/scheduler'
import { LevelSheet } from './LevelSheet'

/** "Starting level: New to Khmer. Change", on Today for the first three study days. Then it lives in Settings. */
export function LevelLine() {
  const data = useStudyData()
  const t = useT('intro').levelLine
  const [open, setOpen] = useState(false)
  if (!data || !inFirstDays(data.log.events, data.settings, data.now)) return null
  const level = levelOf(data.settings)
  const title = levelOptions(APP_COURSE).find((o) => o.level === level)?.title
  return (
    <div className="mt-2 flex items-center justify-center gap-1 text-[14px] text-muted">
      <span>
        {t.level} <span className="text-fg">{title}</span>
      </span>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-11 items-center rounded-full px-2.5 font-medium text-accent transition-colors hover:bg-accent-soft"
      >
        {t.change}
      </button>
      <LevelSheet open={open} onClose={() => setOpen(false)} />
    </div>
  )
}
