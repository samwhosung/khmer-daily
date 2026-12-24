import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Check, CloudUpload, Copy, ExternalLink, X } from 'lucide-react'
import { accountSheet } from '../../lib/accountSheet'
import { hasAnswers } from '../../lib/adult'
import { cn } from '../../lib/cn'
import { useEventLog } from '../../lib/events'
import { useT } from '../../lib/i18n'
import { chromeLink, IN_APP } from '../../lib/inApp'
import { session } from '../../lib/session'
import { copyText } from '../../lib/share'
import { useStore } from '../../lib/store'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Step } from '../ui/Step'

/** The phone's real browser: the one that can keep the app. Names stay as they are in both languages. */
export const REAL_BROWSER = IN_APP?.os === 'ios' ? 'Safari' : 'Chrome'

const BUTTON = 'inline-flex min-h-12 max-w-full items-center justify-center gap-2 self-start rounded-full px-5 py-2 font-semibold transition-[filter]'
const FILLED = 'bg-accent text-accent-fg hover:brightness-105 active:brightness-95'

/** Still on the page this long after "Open in Chrome": the app didn't let him out. */
const STUCK_MS = 1500

/** He has tapped it in this tab. Facebook's browser may answer the tap by loading the page again, and the timer is gone. */
const LEFT = 'kd-left'
const hasTapped = () => {
  try {
    return sessionStorage.getItem(LEFT) === '1'
  } catch {
    return false // storage blocked
  }
}
const rememberTap = () => {
  try {
    sessionStorage.setItem(LEFT, '1')
  } catch {
    // Then the timer has to do.
  }
}

/** Whether "Open in Chrome" has left him here, and what its tap does. `onStuck`: as that turns out. */
export function useWayOut(onStuck?: () => void) {
  const [stuck, setStuck] = useState(hasTapped)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const tapped = () => {
    rememberTap()
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      if (document.visibilityState !== 'visible') return
      setStuck(true)
      onStuck?.()
    }, STUCK_MS)
  }
  return { stuck, tapped }
}

/**
 * In another app's browser (lib/inApp.ts), on Today and in Settings: how to get out, in place of what this browser
 * can't do. Nothing comes along, so it says to go now, or from his first answer on, to back it up first: everywhere the same.
 * Not to be waved away: it's true every day.
 * With an account it says how to get back in over there, and shows the code for it.
 * A button on Android; on an iPhone, or when the button did nothing, the steps by hand and the link to copy.
 * With any answer here, backing them up is the first button and leaving the second. `settings`: the form for it stands right below.
 */
export function LeaveCard({ settings, className }: { settings?: boolean; className?: string }) {
  const t = useT('facebook').leave
  const { freshLocal, turnOnSync } = useT('today').install
  const { status } = useStore(session)
  const { events } = useEventLog()
  const signedIn = status === 'signed-in'
  const keep = !signedIn && hasAnswers(events)
  const backUp = keep && !settings
  const { stuck, tapped } = useWayOut()
  const id = useId()
  const address = `${location.origin}/`
  const android = IN_APP?.os === 'android'
  const steps = !android || stuck
  return (
    <Card role="region" aria-labelledby={id} className={cn('flex flex-col gap-3 px-4 py-4 text-[15px]', className)}>
      <h2 id={id} className="text-[17px] font-semibold leading-snug text-balance">
        {signedIn ? t.backedUpTitle(REAL_BROWSER) : t.title(REAL_BROWSER)}
      </h2>
      {signedIn ? (
        <>
          <p>{t.backedUp(REAL_BROWSER)}</p>
          <button type="button" onClick={() => accountSheet.set({ show: 'code' })} className={cn(BUTTON, FILLED)}>
            {t.showCode}
          </button>
        </>
      ) : (
        <p>
          {t.where(IN_APP?.app ?? null)} {keep ? freshLocal : t.fresh(REAL_BROWSER)}
        </p>
      )}
      {backUp && (
        <Link to="/settings#sync" state={{ nameNow: true }} className={cn(BUTTON, FILLED)}>
          <CloudUpload size={18} aria-hidden className="shrink-0" />
          {turnOnSync}
        </Link>
      )}
      {android && (
        <a
          href={chromeLink(address)}
          onClick={tapped}
          // The button that did nothing isn't the filled one any more: the steps by hand stand under it.
          className={cn(BUTTON, keep || signedIn || stuck ? 'bg-surface-2 hover:brightness-95' : FILLED)}
        >
          <ExternalLink size={18} aria-hidden className="shrink-0" />
          {t.openChrome}
        </a>
      )}
      <div role="status" className="flex flex-col gap-2.5 empty:hidden">
        {steps && (
          <>
            {android && <p className="font-semibold">{t.nothing}</p>}
            <MenuPicture />
            <ol className="flex flex-col gap-2 pl-7">
              <Step n={1}>
                {t.tap} <b aria-label={t.menu}>•••</b>
                {t.corner}
              </Step>
              <Step n={2}>
                {t.choose} <b lang="en">“{t.external}”</b> {t.or} <b lang="en">“{t.openIn(REAL_BROWSER)}”</b>
              </Step>
            </ol>
            <p className="text-[14px] text-muted">
              {t.paste(REAL_BROWSER)}
              {/* The link takes the code's place on the clipboard. */}
              {signedIn && ` ${t.thenCode}`}
            </p>
          </>
        )}
      </div>
      {steps && <CopyLink address={address} />}
      <p className="text-[14px] text-muted">{t.already}</p>
    </Card>
  )
}

function CopyLink({ address }: { address: string }) {
  const t = useT('facebook').leave
  const [copied, setCopied] = useState<boolean | null>(null)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(null), 3000)
    return () => clearTimeout(timer)
  }, [copied])
  return (
    <>
      <Button variant="secondary" className="h-12 self-start whitespace-nowrap" icon={copied ? <Check size={18} /> : <Copy size={18} />} onClick={() => void copyText(address).then(setCopied)}>
        <span aria-live="polite">{copied ? t.copied : t.copy}</span>
      </Button>
      {copied === false && (
        <label className="block text-[14px] text-muted">
          {t.byHand}
          <input readOnly value={address} onFocus={(e) => e.target.select()} className="mt-1 h-11 w-full rounded-full border border-line bg-bg px-4 text-[16px] text-fg" />
        </label>
      )}
    </>
  )
}

/** The bar these browsers put over a page, with its menu button marked. */
function MenuPicture() {
  return (
    <div aria-hidden className="flex h-11 items-center gap-3 rounded-xl border border-line bg-surface-2 pl-3 pr-1.5 text-muted">
      <X size={16} />
      <span className="min-w-0 flex-1 truncate text-center text-[13px]">{location.hostname}</span>
      <span className="flex h-8 w-11 items-center justify-center rounded-full bg-accent text-[15px] font-bold tracking-wider text-accent-fg">•••</span>
    </div>
  )
}
