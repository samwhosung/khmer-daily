import { Link } from 'react-router'
import { Check, ChevronRight } from 'lucide-react'
import { courseOf } from '@shared/content'
import { APP_COURSE } from '../../lib/app'
import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'
import { hasCheck, levelOf, levelOptions, levelsOf, setLevel, skipCount } from '../../lib/level'
import { useStudyData } from '../../lib/scheduler'
import { useSettings } from '../../lib/settings'

/**
 * The starting points as a radio group: four levels, each saying how many phrases it would leave
 * out, and "I understand a lot, I just can't say it". A level above the first offers the quick
 * check. Changing it never touches cards already started, so it's safe to change at any time.
 * `intro`: for the first run, just the question. A number of phrases says nothing to someone who
 * hasn't seen one, and the phrases may still be on their way. In two columns on a phone held sideways, or
 * the last ones would be out of sight.
 */
export function LevelPicker({ intro = false }: { intro?: boolean }) {
  const data = useStudyData()
  const t = useT('today').level
  const [settings] = useSettings()
  const course = data ? courseOf(data.deck) : APP_COURSE
  const current = levelOf(settings, course)
  const options = data ? levelsOf(data.deck) : levelOptions(course)

  return (
    <div>
      <div role="radiogroup" aria-label={t.group} className={cn('flex flex-col gap-2', intro && 'short:gap-1.5 low:landscape:grid low:landscape:grid-cols-2')}>
        {options.map((o) => {
          const on = o.level === current
          const skips = o.level && !intro && data ? skipCount(data.deck, data.states, o.level) : 0
          return (
            <button
              key={o.level}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setLevel(o.level, course)}
              className={cn(
                'flex min-h-16 items-center gap-3.5 rounded-2xl px-4 py-3 text-left transition-colors',
                // On a short phone, room for what's under it on the first screen.
                intro && 'short:min-h-13 short:py-0.5',
                on ? 'bg-accent-soft ring-2 ring-accent' : 'bg-surface ring-1 ring-line hover:bg-surface-2',
              )}
            >
              <span aria-hidden className="text-[24px] leading-none">
                {o.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold text-balance">{o.title}</span>
                <span className="block text-[13px] text-muted">
                  {o.sub}
                  {skips > 0 && ` · ${t.skips(skips)}`}
                </span>
              </span>
              {on && <Check aria-hidden size={20} className="shrink-0 text-accent" />}
            </button>
          )
        })}
      </div>
      {!intro && hasCheck(current) && (
        <Link
          to="/level-check"
          className="mt-3 flex min-h-12 items-center gap-2 rounded-full bg-surface-2 px-4 text-[15px] font-medium transition-colors hover:bg-line/60"
        >
          <span aria-hidden>🎧</span>
          <span className="flex-1">{t.quickCheck}</span>
          <ChevronRight size={18} className="text-muted" aria-hidden />
        </Link>
      )}
    </div>
  )
}
