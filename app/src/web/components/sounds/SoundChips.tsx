import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import type { SoundGuide } from '@shared/content'
import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'
import { TAP_44 } from '../ui/PlayButton'

/**
 * "Tricky: ng at the start of a sound": the hard sounds of a word or phrase, each a link to
 * its guide.
 */
export function SoundChips({ sounds, className }: { sounds: SoundGuide[]; className?: string }) {
  const t = useT('enapp').sounds
  if (!sounds.length) return null
  return (
    <ul aria-label={t.tricky} className={cn('flex flex-wrap justify-center gap-2', className)}>
      {sounds.map((s) => (
        <li key={s.id}>
          <Link
            to={`/sounds/${s.id}`}
            onClick={(e) => e.stopPropagation()}
            className={cn(TAP_44, 'inline-flex min-h-9 items-center gap-1 rounded-full bg-surface-2 py-1.5 pl-3.5 pr-2.5 text-left text-[14px] leading-snug transition-colors hover:bg-line')}
          >
            <span>
              <span className="text-muted">{t.trickyOne}</span> {s.title}
            </span>
            <ChevronRight size={15} aria-hidden className="shrink-0 text-faint" />
          </Link>
        </li>
      ))}
    </ul>
  )
}
