import { useState } from 'react'
import { closeAccountSheet, startOver } from '../../lib/accountSheet'
import { authErrorMessage, deleteAccount } from '../../lib/auth'
import { useEventLog } from '../../lib/events'
import { useT } from '../../lib/i18n'
import { forgetPhone } from '../../lib/ownData'
import { session } from '../../lib/session'
import { useStore } from '../../lib/store'
import { Button } from '../ui/Button'
import { Sheet } from '../ui/Sheet'
import { Problem } from './parts'

/** What goes, and the second tap. With an account: everything everywhere. Without: what's on this phone, which is all there is. */
export function DeleteSheet() {
  const t = useT('accounts')
  const { me } = useStore(session)
  const { events } = useEventLog()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const go = async () => {
    setBusy(true)
    setError(null)
    try {
      await (me ? deleteAccount() : forgetPhone())
      startOver()
    } catch (e) {
      setError(authErrorMessage(e))
      setBusy(false)
    }
  }
  return (
    <Sheet open onClose={closeAccountSheet} title={me ? t.data.removeAccount : t.data.remove}>
      <div className="flex flex-col gap-3 text-[15px]">
        {me ? (
          <>
            <p>{t.delete.account}</p>
            <p className="text-muted">{t.delete.others}</p>
            {me.passkeys.length > 0 && <p className="text-muted">{t.delete.passkey}</p>}
          </>
        ) : (
          <p>{t.delete.phone(events.filter((e) => e.kind === 'review').length)}</p>
        )}
        {error && <Problem>{error}</Problem>}
        <div className="mt-2 flex flex-col gap-2">
          <Button variant="danger" size="lg" block loading={busy} onClick={() => void go()}>
            {t.delete.yes}
          </Button>
          <Button variant="ghost" size="lg" block disabled={busy} onClick={closeAccountSheet}>
            {t.delete.no}
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
