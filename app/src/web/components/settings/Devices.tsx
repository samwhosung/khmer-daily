import { useState } from 'react'
import { KeyRound, Pencil, Plus, Trash2 } from 'lucide-react'
import { WebAuthnError } from '@simplewebauthn/browser'
import type { Passkey } from '@shared/api'
import { addPasskey, authErrorMessage, passkeysSupported, removePasskey, renamePasskey, useMe } from '../../lib/auth'
import { useT, type Strings } from '../../lib/i18n'
import { isIPad } from '../../lib/install'
import { passkeyHere, rememberPasskey } from '../../lib/passkeyHere'
import { Button } from '../ui/Button'
import { IconButton } from '../ui/IconButton'
import { ago, shortDate } from '../ui/format'
import { Group } from './Group'

/** A sensible default name for a passkey made on this device. */
function deviceName(t: Strings<'settings'>['devices']) {
  const ua = navigator.userAgent
  if (/Android/i.test(ua)) return t.androidPhone
  if (/iPhone/i.test(ua)) return 'iPhone'
  if (isIPad()) return 'iPad'
  if (/Macintosh/i.test(ua)) return 'Mac'
  if (/Windows/i.test(ua)) return t.windowsPc
  return t.thisDevice
}

function PasskeyRow({ passkey, here, onlyOne, onError }: { passkey: Passkey; here: boolean; onlyOne: boolean; onError: (msg: string) => void }) {
  const t = useT('settings').devices
  const common = useT('common')
  const [mode, setMode] = useState<'view' | 'rename' | 'remove'>('view')
  const [label, setLabel] = useState(passkey.label)
  /** What he opened last: when it closes, the focus goes back to its button. */
  const [from, setFrom] = useState<'rename' | 'remove' | null>(null)
  const [busy, setBusy] = useState(false)

  const open = (what: 'rename' | 'remove') => {
    setFrom(what)
    setMode(what)
  }
  const cancel = () => {
    setMode('view')
    setLabel(passkey.label)
  }

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await action()
      setMode('view')
    } catch (e) {
      onError(authErrorMessage(e))
    }
    setBusy(false)
  }

  if (mode === 'rename') {
    return (
      <form
        className="flex flex-wrap items-center justify-end gap-2 px-4 py-2.5"
        onKeyDown={(e) => e.key === 'Escape' && cancel()}
        onSubmit={(e) => {
          e.preventDefault()
          if (label.trim()) void run(() => renamePasskey(passkey.id, label.trim()))
        }}
      >
        <input
          autoFocus
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          aria-label={t.name}
          maxLength={40}
          className="h-11 min-w-0 flex-[1_0_100%] rounded-full border border-line bg-bg px-4 text-[16px] focus:border-accent focus:outline-none sm:flex-1"
        />
        <Button type="submit" loading={busy} disabled={!label.trim()}>
          {common.save}
        </Button>
        <Button type="button" variant="ghost" onClick={cancel}>
          {common.cancel}
        </Button>
      </form>
    )
  }

  return (
    <div className="flex min-h-16 flex-wrap items-center gap-x-3 gap-y-1 py-2.5 pl-4 pr-2">
      <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted">
        <KeyRound size={18} />
      </span>
      <div className="min-w-0 flex-1 basis-20">
        <div className="truncate text-[16px]">{passkey.label}</div>
        <div className="text-[13px] text-muted">
          {mode === 'view' && here && `${t.thisDevice} · `}
          {mode === 'remove' ? t.confirmRemove : passkey.lastUsedAt ? t.used(ago(passkey.lastUsedAt)) : t.added(shortDate(passkey.createdAt))}
        </div>
      </div>
      {mode === 'remove' ? (
        // Under the words: beside them, on a phone, these would stand in a column of one each.
        <div className="flex basis-full flex-wrap justify-end gap-1" onKeyDown={(e) => e.key === 'Escape' && cancel()}>
          <Button autoFocus variant="ghost" onClick={cancel}>
            {t.keep}
          </Button>
          <Button variant="danger" loading={busy} onClick={() => void run(() => removePasskey(passkey.id))}>
            {t.remove}
          </Button>
        </div>
      ) : (
        <div className="ml-auto flex gap-3">
          <IconButton autoFocus={from === 'rename'} label={t.renameOne(passkey.label)} onClick={() => open('rename')}>
            <Pencil size={18} />
          </IconButton>
          <IconButton
            label={onlyOne ? t.onlyOne : t.removeOne(passkey.label)}
            autoFocus={from === 'remove'}
            disabled={onlyOne}
            onClick={() => open('remove')}
          >
            <Trash2 size={18} />
          </IconButton>
        </div>
      )}
    </div>
  )
}

export function Devices() {
  const t = useT('settings').devices
  const { lostPhone } = useT('stumbles')
  const { me } = useMe()
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!me || (!me.passkeys.length && !passkeysSupported())) return null

  const here = passkeyHere()
  const listed = me.passkeys.some((p) => p.id === here)
  const add = async () => {
    setAdding(true)
    setError(null)
    try {
      await addPasskey(deviceName(t))
    } catch (e) {
      // authErrorMessage says "Sign in instead" here, which makes no sense when signed in.
      const already = e instanceof WebAuthnError && e.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED'
      if (already && me.passkeys.length === 1) rememberPasskey(me.passkeys[0]) // then it's that one
      setError(already ? t.alreadyHere : authErrorMessage(e))
    }
    setAdding(false)
  }

  return (
    <Group title={t.title} note={error ? <span className="text-again">{error}</span> : listed ? lostPhone : t.note}>
      {me.passkeys.map((p) => (
        <PasskeyRow key={p.id} passkey={p} here={p.id === here} onlyOne={me.passkeys.length === 1 && !me.code} onError={setError} />
      ))}
      {!listed && (
        <div className="px-4 py-3">
          <Button variant="secondary" block loading={adding} icon={<Plus size={18} />} onClick={() => void add()}>
            {t.add}
          </Button>
        </div>
      )}
    </Group>
  )
}
