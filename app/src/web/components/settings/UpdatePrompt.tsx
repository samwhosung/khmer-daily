import { createPortal } from 'react-dom'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { RefreshCw, X } from 'lucide-react'
import { useT } from '../../lib/i18n'
import { firstRunOpen } from '../../lib/intro'
import { useStore } from '../../lib/store'
import { noticeShown, unsavedAnswers } from '../../lib/trouble'
import { Button } from '../ui/Button'
import { IconButton } from '../ui/IconButton'

const HOUR = 60 * 60 * 1000

/**
 * Registers the service worker and shows a small toast when a new version is waiting. Not over the
 * first run, nor while he's `busy` (a session, a game), nor over another line at the top. Nothing says "ready to work offline" when the
 * worker is in: that's true of the app, not of its sounds, which come later (lib/nextSounds.ts, or
 * the download in Settings).
 * Mount once at the app root.
 */
export function UpdatePrompt({ busy }: { busy: boolean }) {
  const t = useT('settings').update
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    // The app stays open for days on a phone, and is resumed far more often than reopened:
    // look for a new version hourly and each time it comes back to the foreground.
    onRegisteredSW(_url, registration) {
      if (!registration) return
      const check = () => void registration.update().catch(() => {}) // offline: the next check
      setInterval(check, HOUR)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return
        // Already downloaded but dismissed with "Later": offer it again.
        if (registration.waiting) setNeedRefresh(true)
        else check()
      })
    },
  })

  // The new version takes over, then the page starts again with it. The library does that only for a
  // page that had a worker when it opened: someone's very first visit didn't, and a phone can keep
  // that one open until the next release.
  const reload = async () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
    if ((await navigator.serviceWorker.getRegistration())?.waiting) await updateServiceWorker()
    else window.location.reload() // another tab has already switched
  }

  const firstRun = useStore(firstRunOpen)
  // Reloading would lose answers the phone couldn't save.
  const unsaved = useStore(unsavedAnswers)
  // Those lines are in the same place (trust/Notices).
  const notice = useStore(noticeShown)
  const waits = unsaved || notice || firstRun || busy

  if (waits || !needRefresh) return null

  // On the body, not in the app: that's out of reach while a sheet is open (ui/useModal), and this shows above sheets.
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-4 pt-[calc(env(safe-area-inset-top)+12px)]">
      <div
        role="status"
        className="pointer-events-auto flex w-full max-w-sm flex-wrap items-center gap-x-3 rounded-2xl border border-line bg-surface py-2 pl-4 pr-2 shadow-sheet animate-rise"
      >
        <RefreshCw size={18} className="shrink-0 text-accent" aria-hidden />
        <span className="min-w-20 flex-1 text-[14px] font-medium">{t.available}</span>
        {/* With big phone text on a line of their own: side by side, "Later" was off the screen. */}
        <div className="ml-auto flex items-center gap-3">
          <Button size="sm" onClick={() => void reload()}>
            {t.reload}
          </Button>
          <IconButton label={t.later} onClick={() => setNeedRefresh(false)}>
            <X size={18} />
          </IconButton>
        </div>
      </div>
    </div>,
    document.body,
  )
}
