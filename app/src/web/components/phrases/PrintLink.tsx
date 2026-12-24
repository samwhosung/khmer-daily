import { Printer } from 'lucide-react'
import type { Note } from '@shared/content'
import { APP_COURSE } from '../../lib/app'
import { useT } from '../../lib/i18n'
import { useSettings } from '../../lib/settings'

/** A part's place on that page, as part_id in pages.py makes it. */
export const partId = (group: string) => `part-${group.toLowerCase().replace(/[^a-z0-9\u0080-\uffff]+/g, '-')}`

/** To the theme's own web page (deck/publish/pages.py), beside the app: made to print, and to pass on. It has no 18+ lines, so a theme of nothing else has none.
 * With one of its headings open, to that part; and in the learner's own voice and wording. */
export function PrintLink({ theme, group, notes }: { theme: string; group?: string | null; notes: Note[] }) {
  const t = useT('pages')
  const [{ learner }] = useSettings()
  if (!notes.some((n) => !n.adult)) return null
  return (
    <a
      href={`${APP_COURSE === 'en' ? `/english/${theme}` : `/khmer/${theme}?voice=${learner === 'woman' ? 'hers' : 'his'}`}${group ? `#${encodeURIComponent(partId(group))}` : ''}`}
      target="_blank"
      rel="noopener"
      aria-label={t.print}
      title={t.print}
      className="mt-[22px] inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-fg"
    >
      <Printer size={20} aria-hidden />
    </a>
  )
}
