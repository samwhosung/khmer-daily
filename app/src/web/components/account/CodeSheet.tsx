import { useEffect, useState } from 'react'
import { Check, Copy, Send } from 'lucide-react'
import { showCode } from '@shared/code'
import { closeAccountSheet } from '../../lib/accountSheet'
import { APP_NAME } from '../../lib/app'
import { authErrorMessage, makeCode, refreshMe } from '../../lib/auth'
import { useBackupCode, useCodeInDoubt } from '../../lib/backupCode'
import { useT } from '../../lib/i18n'
import { session } from '../../lib/session'
import { copyText } from '../../lib/share'
import { useStore } from '../../lib/store'
import { Button } from '../ui/Button'
import { Sheet } from '../ui/Sheet'
import { CodeDigits, Problem } from './parts'

/** The backup code: shown when it's made and from Settings. Or how to make one, if this phone doesn't know it. */
export function CodeSheet({ fresh }: { fresh?: boolean }) {
  const t = useT('accounts').code
  const code = useBackupCode()
  const { me } = useStore(session)
  const hasOne = !!me?.code
  const doubt = useCodeInDoubt()
  const { codeInDoubt } = useT('mend')
  // Here, not in Make: that one starts over when the code above it goes or comes.
  const [error, setError] = useState<string | null>(null)
  // Is it still the one? It may have been replaced on another phone, or here without an answer.
  useEffect(() => void (fresh || refreshMe()), [fresh])
  // That look may find that the login has ended: then there's no code to show or make, and the screen below says why.
  useEffect(() => void (me || closeAccountSheet()), [me])
  if (!me || code === undefined) return null
  return (
    <Sheet
      open
      onClose={closeAccountSheet}
      title={code || hasOne ? t.title : t.make}
      footer={
        fresh && (
          <Button variant="secondary" size="lg" block onClick={closeAccountSheet}>
            {t.done}
          </Button>
        )
      }
    >
      {code ? (
        <Shown code={code} fresh={fresh} error={error} onError={setError} />
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-[15px]">{doubt ? codeInDoubt : hasOne ? t.elsewhere : t.none}</p>
          <Make again={hasOne} error={error} onError={setError} />
        </div>
      )}
    </Sheet>
  )
}

type Failed = { error: string | null; onError: (message: string | null) => void }

function Shown({ code, fresh, error, onError }: { code: string; fresh?: boolean } & Failed) {
  const t = useT('accounts').code
  const [copied, setCopied] = useState(false)
  const [refused, setRefused] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  // The share sheet: to a chat with himself, his notes, his mail. Closing it is no error.
  const share = () => navigator.share({ text: t.message(APP_NAME, showCode(code), location.host) }).catch(() => undefined)
  const copy = async () => {
    const ok = await copyText(showCode(code))
    setCopied(ok)
    setRefused(!ok) // some browsers inside other apps don't let a page copy
  }
  const canShare = typeof navigator.share === 'function'

  return (
    <div className="flex flex-col gap-4">
      <CodeDigits code={code} />
      <p className="text-[15px]">{t.keep}</p>
      <div className="flex flex-col gap-2">
        {canShare && (
          <Button size="lg" block icon={<Send size={18} />} onClick={() => void share()}>
            {t.send}
          </Button>
        )}
        <Button variant={canShare ? 'secondary' : 'primary'} size="lg" block icon={copied ? <Check size={18} /> : <Copy size={18} />} onClick={() => void copy()}>
          <span aria-live="polite">{copied ? t.copied : t.copy}</span>
        </Button>
        {refused && <Problem>{t.noCopy}</Problem>}
      </div>
      {!fresh && <p className="text-[14px] leading-snug text-muted">{t.otherPhone}</p>}
      {!fresh && <Make again error={error} onError={onError} />}
    </div>
  )
}

/** On a small phone the warning and its button come up below the edge of the sheet. */
const toView = (el: HTMLElement | null) => {
  el?.scrollIntoView({ block: 'nearest' })
}

/** Makes a code. `again`: there is one, so it says first what that does to the old one. */
function Make({ again, error, onError }: { again: boolean } & Failed) {
  const t = useT('accounts').code
  const common = useT('common')
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const make = async () => {
    setBusy(true)
    onError(null)
    try {
      await makeCode() // it's on screen now
    } catch (e) {
      onError(authErrorMessage(e))
    }
    setAsking(false)
    setBusy(false)
  }
  if (again && !asking)
    return (
      <div className="flex flex-col gap-3">
        {error && <Problem>{error}</Problem>}
        <Button variant="ghost" block onClick={() => setAsking(true)}>
          {t.makeNew}
        </Button>
      </div>
    )
  return (
    <div ref={toView} className="flex flex-col gap-3">
      {again && <p className="text-[14px] leading-snug text-muted">{t.newWarning}</p>}
      {error && <Problem>{error}</Problem>}
      <Button size="lg" variant={again ? 'danger' : 'primary'} block loading={busy} onClick={() => void make()}>
        {again ? t.makeNew : t.make}
      </Button>
      {again && (
        <Button variant="ghost" block onClick={() => setAsking(false)}>
          {common.cancel}
        </Button>
      )}
    </div>
  )
}
