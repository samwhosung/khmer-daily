import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { CloudUpload, KeyRound, LogIn, LogOut, ShieldCheck, Trash2 } from 'lucide-react'
import type { Me } from '@shared/api'
import { accountSheet } from '../../lib/accountSheet'
import { authErrorMessage, checkRoom, createAccount, useMe } from '../../lib/auth'
import { getMeta } from '../../lib/db'
import { useEventLog } from '../../lib/events'
import { useProgress } from '../../lib/knowledge'
import { useT } from '../../lib/i18n'
import { IN_APP } from '../../lib/inApp'
import { safariForgets } from '../../lib/install'
import { session } from '../../lib/session'
import { useStore } from '../../lib/store'
import { useSyncStatus } from '../../lib/sync'
import { LeaveCard } from '../leave/LeaveCard'
import { Devices } from '../settings/Devices'
import { Group, Row } from '../settings/Group'
import { Button } from '../ui/Button'
import { ago } from '../ui/format'
import { Problem, TapRow } from './parts'

/** Settings → backing up (an account, optional), and deleting it all. */
export function Backup() {
  const { me } = useMe()
  return (
    <>
      <div id="sync" className="scroll-mt-4">
        {/* In another app's browser: best to get out of it first. An account works there too (with the backup code), and is
            the only way to take along what he has learned there. */}
        {IN_APP && !me && <LeaveCard settings className="mt-8" />}
        {me ? <Account me={me} /> : <SetUp />}
      </div>
      <YourData signedIn={!!me} />
    </>
  )
}

function SetUp() {
  const { backup: t, today } = useT('accounts')
  const common = useT('common')
  const { privacy } = useT('trust')
  const { ended, left } = useStore(session)
  const out = ended || left
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  /** After another account it asks whose answers these are (lib/auth.ts askWhose). Before the first, the form says where they go. */
  const [asks, setAsks] = useState(true)
  const started = useProgress()?.started ?? 0
  const goesIn = !asks && started > 0
  const [busy, setBusy] = useState<'room' | 'create' | 'code' | null>(null)
  const [error, setError] = useState<string | null>(null)
  /** The passkey dialog came up and nothing came of it: he can do without. */
  const [failed, setFailed] = useState(false)
  // The browser only brings the field into view, and leaves its button under the tab bar or the keyboard: both go to the top.
  const form = useRef<HTMLFormElement>(null)
  // (In braces: newer browsers return a promise from scrollIntoView, and React would take it for the clean-up.)
  useEffect(() => {
    form.current?.scrollIntoView({ block: 'start' })
  }, [creating])

  const run = async (kind: 'room' | 'create' | 'code', action: () => Promise<void>) => {
    setBusy(kind)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(authErrorMessage(e))
      setFailed(kind !== 'room')
    }
    setBusy(null)
  }
  // On success the account appears: this section swaps to <Account>, under the code (lib/auth.ts createAccount).
  const create = (passkey: boolean) => run(passkey ? 'create' : 'code', () => createAccount(name.trim(), { passkey }))
  const start = () =>
    void run('room', async () => {
      await checkRoom()
      setAsks(!!(await getMeta('userId')))
      setCreating(true)
    })
  // From a "Back it up" somewhere else: he has said so already. Once: not again after signing out, or on a reload.
  const { state, hash } = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    if (!state?.nameNow) return
    navigate({ hash }, { replace: true, state: null })
    start()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only for that one tap
  }, [state])
  // Signed out, he has an account: that way in comes first, or he'd make a second one.
  const toSignIn = () => accountSheet.set({ show: 'sign-in' })
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    void create(true)
  }

  return (
    <Group title={t.setUpTitle}>
      <Row label={ended ? t.ended : left ? t.left : t.localOnly} hint={out ? t.endedHint : safariForgets() ? `${t.safariHint} ${t.localHint}` : t.localHint} />
      {creating ? (
        <form ref={form} onSubmit={onSubmit} className="flex scroll-mt-4 flex-col gap-2.5 px-4 py-3 animate-rise">
          <p className="text-[14px] leading-snug text-muted">{t.nameNote}</p>
          <input
            aria-label={t.yourName}
            aria-describedby={goesIn ? 'goes-in' : undefined}
            className="h-12 w-full rounded-full border border-line bg-bg px-4 text-[16px] placeholder:text-muted outline-none transition-colors focus:border-accent"
            placeholder={t.yourName}
            autoComplete="given-name"
            autoFocus
            required
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          {goesIn && (
            <div className="text-[13px] leading-snug text-muted">
              <p id="goes-in">{t.goesIn(started)}</p>
              {/* Hardly ever: a phone somebody lent him. */}
              <details>
                <summary className="flex min-h-11 w-fit cursor-pointer items-center font-medium text-accent">{t.notYours}</summary>
                <p className="pb-1">{t.notYoursHow}</p>
              </details>
            </div>
          )}
          {error && <Problem>{error}</Problem>}
          <Button type="submit" block loading={busy === 'create'} disabled={!name.trim() || !!busy} icon={<CloudUpload size={18} />}>
            {failed ? common.tryAgain : t.save}
          </Button>
          {failed && (
            <Button type="button" variant="secondary" block loading={busy === 'code'} disabled={!name.trim() || !!busy} icon={<KeyRound size={18} />} onClick={() => void create(false)}>
              {t.codeInstead}
            </Button>
          )}
          <Button type="button" variant="ghost" block disabled={!!busy} onClick={() => (setCreating(false), setError(null), setFailed(false))}>
            {common.cancel}
          </Button>
          <Link to="/privacy" className="self-center py-1.5 text-[13px] font-medium text-accent underline-offset-2 hover:underline">
            {privacy}
          </Link>
        </form>
      ) : (
        <div className="flex flex-col gap-1.5 px-4 py-3">
          {error && <Problem>{error}</Problem>}
          {out && (
            <Button variant="secondary" block icon={<LogIn size={18} />} onClick={toSignIn}>
              {today.signIn}
            </Button>
          )}
          <Button variant={out ? 'ghost' : 'secondary'} block loading={busy === 'room'} icon={<CloudUpload size={18} />} onClick={start}>
            {t.start}
          </Button>
          {!out && (
            <Button variant="ghost" block onClick={toSignIn}>
              {t.signIn}
            </Button>
          )}
        </div>
      )}
    </Group>
  )
}

function Account({ me }: { me: Me }) {
  const { status, lastSyncedAt, unsynced } = useSyncStatus()
  const t = useT('accounts').backup
  const state =
    status === 'syncing'
      ? t.busy
      : status === 'offline'
        ? t.offline(unsynced)
        : status === 'error'
          ? t.failed
          : lastSyncedAt
            ? t.done(ago(lastSyncedAt))
            : t.never
  return (
    <>
      <Group title={t.title}>
        <Row label={me.name} hint={state}>
          <Button variant="ghost" icon={<LogOut size={18} />} onClick={() => accountSheet.set({ show: 'sign-out' })}>
            {t.signOut}
          </Button>
        </Row>
        {/* undefined: a server from before the codes. */}
        {me.code !== undefined && (
          <TapRow
            icon={<ShieldCheck size={20} />}
            label={me.code ? t.code : t.noCode}
            hint={me.code ? t.codeHint : t.noCodeHint}
            onClick={() => accountSheet.set({ show: 'code' })}
          />
        )}
      </Group>
      <Devices />
    </>
  )
}

/** Delete it. Only once there is something. */
function YourData({ signedIn }: { signedIn: boolean }) {
  const t = useT('accounts').data
  const { events } = useEventLog()
  if (!events.length && !signedIn) return null
  return (
    <Group title={t.title}>
      <TapRow icon={<Trash2 size={20} />} danger label={signedIn ? t.removeAccount : t.remove} onClick={() => accountSheet.set({ show: 'delete' })} />
    </Group>
  )
}
