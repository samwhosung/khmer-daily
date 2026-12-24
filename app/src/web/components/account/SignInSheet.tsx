import { useEffect, useRef, useState, type FormEvent } from 'react'
import { KeyRound } from 'lucide-react'
import { CODE_LENGTH, readCode, showCode, tidyCode } from '@shared/code'
import { closeAccountSheet } from '../../lib/accountSheet'
import { ApiError } from '../../lib/api'
import { authErrorMessage, closedIt, isCanceled, passkeysSupported, signIn, signInWithCode } from '../../lib/auth'
import { storedCode } from '../../lib/backupCode'
import { useT } from '../../lib/i18n'
import { apartFromSafari } from '../../lib/install'
import { session } from '../../lib/session'
import { Button } from '../ui/Button'
import { Sheet } from '../ui/Sheet'
import { Problem } from './parts'

type Way = 'passkey' | 'code'

/** Sign in: with a passkey, where the browser has them, or with the backup code. */
export function SignInSheet() {
  const t = useT('accounts').signIn
  const [busy, setBusy] = useState<Way | null>(null)
  /** Shown at the way that failed. `wrong`: the server doesn't know this code. */
  const [error, setError] = useState<{ way: Way; text: string; wrong: boolean } | null>(null)
  const [text, setText] = useState('')
  const passkeys = passkeysSupported()
  const code = readCode(text)
  // The filled button is the way he has chosen: with something in the box, that's the code.
  const byCode = !passkeys || !!text.trim()

  // A login that ended by itself left the code on this phone: he needn't look for it.
  const kept = useRef('')
  useEffect(() => {
    if (!session.get().ended) return
    void storedCode().then((c) => {
      if (!c) return
      kept.current = showCode(c.code)
      setText((typed) => typed || kept.current)
    })
  }, [])

  // On success the sheet closes, and the screen under it changes by itself.
  const run = async (way: Way, action: () => Promise<void>) => {
    setBusy(way)
    setError(null)
    try {
      await action()
      closeAccountSheet()
    } catch (e) {
      if (!isCanceled(e)) setError({ way, text: way === 'passkey' && closedIt(e) ? t.notThrough : authErrorMessage(e), wrong: e instanceof ApiError && e.status === 401 })
      setBusy(null)
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (code) void run('code', () => signInWithCode(code))
  }

  return (
    <Sheet open onClose={closeAccountSheet} title={t.title}>
      <div className="flex flex-col gap-4">
        {passkeys && (
          <>
            <div>
              <Button variant={byCode ? 'secondary' : 'primary'} size="lg" block className="px-4" loading={busy === 'passkey'} disabled={!!busy} icon={<KeyRound size={18} />} onClick={() => void run('passkey', signIn)}>
                {t.passkey}
              </Button>
              <div className="mt-2 text-center">
                {error?.way === 'passkey' ? <Problem>{error.text}</Problem> : <p className="text-[13px] text-muted">{t.passkeyNote}</p>}
              </div>
            </div>
            <div className="flex items-center gap-3 text-[13px] text-muted">
              <span className="h-px flex-1 bg-line" />
              {t.or}
              <span className="h-px flex-1 bg-line" />
            </div>
          </>
        )}
        <form onSubmit={submit} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-[14px] font-medium">
              {t.code} <span className="font-normal text-muted">· {t.codeHint}</span>
            </span>
            <input
              value={text}
              onChange={(e) => {
                const { value, selectionStart } = e.target
                if (error?.way === 'code') setError(null)
                // In fours as he types or pastes, also over a longer one; a correction in the middle stays as he makes it, or the cursor would jump.
                setText((value.length > text.length || readCode(value)) && selectionStart === value.length ? tidyCode(value) : value)
              }}
              // It may be a dead one (that's what a new code does), so the next one takes its place. What he typed himself stays.
              onFocus={(e) => text && text === kept.current && e.target.select()}
              inputMode="numeric"
              autoComplete="off"
              placeholder="0000 0000 0000 0000"
              aria-invalid={text.replace(/\D/g, '').length > CODE_LENGTH || (error?.way === 'code' && error.wrong) || undefined}
              className="h-14 w-full rounded-2xl border border-line bg-bg px-2 text-center text-[min(20px,7vw)] font-semibold tabular-nums placeholder:font-normal placeholder:text-faint outline-none transition-colors focus:border-accent"
            />
          </label>
          {error?.way === 'code' && <Problem>{error.text}</Problem>}
          <p className="text-[13px] leading-snug text-muted">{t.noCodeYet(apartFromSafari())}</p>
          <Button type="submit" size="lg" variant={byCode ? 'primary' : 'secondary'} block loading={busy === 'code'} disabled={!code || !!busy}>
            {t.go}
          </Button>
        </form>
        <p className="text-[13px] leading-snug text-muted">{t.note}</p>
      </div>
    </Sheet>
  )
}
