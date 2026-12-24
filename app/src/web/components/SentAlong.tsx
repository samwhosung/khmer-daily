import { useT } from '../lib/i18n'
import { thisPhoneAndApp } from '../lib/phone'

/** What goes along with a message besides his words, where he can read it before he sends. `detail`: the error, on an error screen. */
export function SentAlong({ detail }: { detail?: string }) {
  const t = useT('insight')
  return (
    <p className="text-[13px] leading-snug text-muted">
      {t.sentAlong}{' '}
      <span lang="en" className="break-words">
        {[thisPhoneAndApp(), detail].filter(Boolean).join(' · ')}
      </span>
    </p>
  )
}
