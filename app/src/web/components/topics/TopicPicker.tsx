import type { Topic } from '@shared/content'
import { cn } from '../../lib/cn'

/** More than these and only their names fit a small phone, without what's in them. Up to twelve (Khmer Daily has 11, English
 *  Daily 15) there is room between the names. */
const WITH_BLURB = 10
const ROOMY = 12

/** The topics as cards to tap on and off, two in a row: all of them on a small phone's screen (components/intro/FirstRun).
 *  With the phone's text at 150 % a word needs the whole row. */
export function TopicPicker({ topics, picked, onChange }: { topics: Topic[]; picked: readonly string[]; onChange: (picked: string[]) => void }) {
  const blurbs = topics.length <= WITH_BLURB
  const roomy = topics.length <= ROOMY
  return (
    <ul className={cn('grid grid-cols-2 max-[259px]:grid-cols-1', roomy ? 'gap-2 short:gap-1.5 tiny:gap-1' : 'gap-1.5 short:gap-1')}>
      {topics.map((t) => {
        const on = picked.includes(t.id)
        return (
          <li key={t.id}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? picked.filter((id) => id !== t.id) : [...picked, t.id])}
              className={cn(
                'flex h-full w-full flex-col rounded-2xl px-2.5 text-left transition-colors',
                blurbs ? 'py-2.5 short:py-1.5' : cn('justify-center py-1.5', roomy ? 'min-h-13 short:min-h-12 tiny:min-h-11 tiny:py-0.5' : 'min-h-11 short:py-0.5'),
                on ? 'bg-accent-soft ring-2 ring-accent' : 'bg-surface ring-1 ring-line hover:bg-surface-2',
              )}
            >
              <span className={cn('flex items-center gap-2', blurbs && 'min-h-9 short:min-h-8')}>
                <span aria-hidden className="text-[20px] leading-none">
                  {t.emoji}
                </span>
                <span className="min-w-0 text-[15px] font-semibold leading-tight text-balance short:text-[14px]">{t.title}</span>
              </span>
              {/* Two lines are enough to tell what's in it; with big phone text it takes what it needs. */}
              {blurbs && <span className="mt-1 line-clamp-2 max-[319px]:line-clamp-none text-[12.5px] leading-tight text-muted short:mt-0.5 short:text-[12px]">{t.blurb}</span>}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
