import { useEffect, useState } from 'react'
import type { CheckCounts } from '@shared/checks'
import { useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { getHelp } from '../../lib/recordApi'
import { helpUrl } from './HelpRow'

/** On the About page: the way to /help, and how much of this app is checked, once anything is. */
export function HelpLink({ className }: { className: string }) {
  const t = useT('help')
  const { course } = useFace()
  const [counts, setCounts] = useState<CheckCounts>()
  useEffect(() => {
    getHelp().then(
      (h) => setCounts(h.counts[course]),
      () => {}, // offline, or a server without it: just the link
    )
  }, [course])
  return (
    <>
      {!!counts?.all[0] && <p className="mb-1 text-[14px] text-muted">{t.counts(counts)}</p>}
      <a href={helpUrl(course)} className={className}>
        {t.about}
      </a>
    </>
  )
}
