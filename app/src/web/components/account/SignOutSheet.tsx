import { useEffect, useState } from 'react'
import { Smartphone, Trash2 } from 'lucide-react'
import { accountSheet, closeAccountSheet, startOver } from '../../lib/accountSheet'
import { authErrorMessage, signOut } from '../../lib/auth'
import { useBackupCode } from '../../lib/backupCode'
import { useT } from '../../lib/i18n'
import { session } from '../../lib/session'
import { useStore } from '../../lib/store'
import { syncBriefly, useSyncStatus } from '../../lib/sync'
import { Button } from '../ui/Button'
import { Sheet } from '../ui/Sheet'
import { Choice, CodeDigits, Problem } from './parts'

/** Sign out: the progress stays on this phone, or goes from it (a shared phone, one that's being passed on). */
export function SignOutSheet() {
  const t = useT('accounts')
  const { me } = useStore(session)
  const { status, unsynced } = useSyncStatus()
  const { signOut: noConnection } = useT('offline')
  const code = useBackupCode()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [backingUp, setBackingUp] = useState(true)
  // A last backup first, so that "remove" loses nothing if there's a connection.
  useEffect(() => void syncBriefly().then(() => setBackingUp(false)), [])
  const lost = backingUp ? 0 : unsynced
  /** It didn't get through (or is still trying). Whoever hands the phone over now can't get back in here until it does. */
  const cutOff = !backingUp && (status === 'offline' || status === 'syncing')

  const leave = async (remove: boolean) => {
    setBusy(true)
    setError(null)
    try {
      await signOut({ remove })
      if (remove) startOver()
      else closeAccountSheet()
    } catch (e) {
      // A full phone may not even take the change that removes something: he can try again.
      setError(authErrorMessage(e))
      setBusy(false)
    }
  }

  return (
    <Sheet open onClose={closeAccountSheet} title={t.signOut.title}>
      <div className="flex flex-col gap-3">
        {me && !me.passkeys.length && code !== undefined && (
          <div className="mb-1 flex flex-col gap-3">
            <p className="text-[15px]">{code ? t.signOut.needCode : t.signOut.needNewCode}</p>
            {code ? (
              <CodeDigits code={code} />
            ) : (
              <Button variant="secondary" block onClick={() => accountSheet.set({ show: 'code' })}>
                {t.code.makeNew}
              </Button>
            )}
          </div>
        )}
        {cutOff && (
          <p role="status" className="text-[15px]">
            {noConnection}
          </p>
        )}
        {error && <Problem>{error}</Problem>}
        <Choice icon={<Smartphone size={22} />} label={t.signOut.keep} hint={t.signOut.keepHint} disabled={busy} onClick={() => void leave(false)} />
        <Choice
          icon={<Trash2 size={22} />}
          label={t.signOut.remove}
          hint={lost ? t.signOut.unsaved(lost) : t.signOut.removeHint}
          warn={lost > 0}
          disabled={busy || backingUp}
          onClick={() => void leave(true)}
        />
      </div>
    </Sheet>
  )
}
