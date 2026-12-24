import { Link } from 'react-router'
import { useT } from '../../lib/i18n'

const link = 'inline-flex min-h-11 items-center px-2 font-medium text-accent underline-offset-2 hover:underline'

/** At the bottom of Settings: who is behind this, and what it keeps. */
export function TrustLinks() {
  const t = useT('trust')
  return (
    <p className="mt-6 flex items-center justify-center text-[14px] text-muted">
      <Link to="/about" className={link}>
        {t.about}
      </Link>
      <span aria-hidden>·</span>
      <Link to="/privacy" className={link}>
        {t.privacy}
      </Link>
    </p>
  )
}

/** Under "Share anonymous stats". */
export function PrivacyLink() {
  const t = useT('trust')
  return (
    <Link to="/privacy" className="inline-flex min-h-11 items-center font-medium text-accent underline-offset-2 hover:underline">
      {t.privacyMore}
    </Link>
  )
}
