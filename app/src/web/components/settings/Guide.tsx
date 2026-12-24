import { ChevronRight } from 'lucide-react'
import { useCourse } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { openIntro } from '../../lib/intro'
import { Group } from './Group'

/** Opens the "How this works" guide: at the romanization panel, or from the start in the English course (no romanization). */
export function Guide() {
  const t = useT('settings').guide
  const en = useCourse() === 'en'
  return (
    <Group title={t.title}>
      <button
        type="button"
        onClick={() => openIntro(en ? 0 : 2)}
        className="flex min-h-16 w-full items-center gap-3.5 rounded-card px-4 py-2.5 text-left transition-colors hover:bg-surface-2"
      >
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[16px] font-bold tracking-tight text-accent">
          {en ? '?' : 'aa'}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px]">{en ? t.howItWorks : t.romanization}</span>
          <span className="block text-[13px] text-muted">{en ? t.howItWorksSub : t.cards}</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-faint" aria-hidden />
      </button>
    </Group>
  )
}
