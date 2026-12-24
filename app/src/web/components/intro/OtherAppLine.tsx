import { langOf, otherAppUrl } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { APP_COURSE, OTHER_APP_ON } from '../../lib/app'

/**
 * On the very first screen, for whoever wants the other app: one quiet line in that app's language. Nobody is sent
 * there by himself, whatever his phone's language: a Khmer friend may be here to look at the Khmer (decisions/0007).
 */
export function OtherAppLine() {
  const t = useT('rest').otherApp
  if (!OTHER_APP_ON) return null
  return (
    <a href={otherAppUrl()} lang={langOf(APP_COURSE === 'en' ? 'km' : 'en')} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 transition-colors hover:bg-surface-2">
      {t.ask}{' '}
      <span lang="en" className="font-semibold text-accent">
        {t.name}
      </span>
    </a>
  )
}
