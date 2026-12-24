import { accountSheet } from '../../lib/accountSheet'
import { useT } from '../../lib/i18n'
import { apartFromSafari } from '../../lib/install'
import { session } from '../../lib/session'
import { useStore } from '../../lib/store'
import { Button } from '../ui/Button'

const signIn = () => accountSheet.set({ show: 'sign-in' })

/** For someone who already has an account: this phone is new, he isn't. Signed in, the first run closes, and everything comes.
 *  On the first screen (`first`) of an iPhone's Home Screen app, FromSafari says it. Neither does to a new account's owner (lib/intro.ts firstRunDue). */
export function SignInLine({ first }: { first?: boolean }) {
  const t = useT('intro').first
  const { status } = useStore(session)
  if (status === 'signed-in' || (first && apartFromSafari())) return null
  return (
    <button type="button" onClick={signIn} className="min-h-11 rounded-full px-4 transition-colors hover:bg-surface-2">
      {t.elsewhere} <span className="font-semibold text-accent">{t.signIn}</span>
    </button>
  )
}

/** A Home Screen app on an iPhone starts empty and looks brand new: above its first question it asks for what he did in Safari. */
export function FromSafari() {
  const t = useT('intro').first
  const { status } = useStore(session)
  if (status === 'signed-in' || !apartFromSafari()) return null
  return (
    <Button variant="secondary" block onClick={signIn} className="mb-3 h-auto! min-h-12 shrink-0 py-2 text-[15px]! leading-snug short:mb-2">
      <span className="text-balance">
        <span className="font-normal">{t.inSafari}</span> {t.bring}
      </span>
    </Button>
  )
}
