import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { useMe } from '../lib/auth'
import { useDeck } from '../lib/content'
import { OTHER_APP_ON } from '../lib/app'
import { APP_NAME, otherAppUrl } from '../lib/course'
import { useT } from '../lib/i18n'
import { IN_APP } from '../lib/inApp'
import { num } from '../lib/num'
import { ScreenTitle } from '../components/AppShell'
import { Backup } from '../components/account/Backup'
import { HelpRow } from '../components/help/HelpRow'
import { AppearanceSettings } from '../components/settings/AppearanceSettings'
import { Feedback } from '../components/settings/Feedback'
import { Guide } from '../components/settings/Guide'
import { HomeScreen } from '../components/settings/HomeScreen'
import { OfflineAudio } from '../components/settings/OfflineAudio'
import { PrivacySettings } from '../components/settings/PrivacySettings'
import { StudySettings } from '../components/settings/StudySettings'
import { TellAFriend } from '../components/share/TellAFriend'
import { Group } from '../components/settings/Group'
import { TrustLinks } from '../components/trust/Links'
import { useScrollToTop } from '../components/ui/useScrollToTop'

/** Set by the admin page once it has loaded here (the admin link's cookie is httpOnly). */
function adminHere(): boolean {
  try {
    return localStorage.getItem('kd-admin') === '1'
  } catch {
    return false
  }
}

export default function Settings() {
  useScrollToTop()
  const t = useT('settings')
  const { app: appVersion } = useT('insight')
  const { deck } = useDeck()
  const { me } = useMe()
  // /settings#sync (from Today): straight to the backup section at the bottom.
  const { hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [hash])
  return (
    <div className="animate-rise">
      <ScreenTitle>{t.title}</ScreenTitle>
      <div className="-mt-8">
        <Feedback />
        <StudySettings />
        <AppearanceSettings />
        <Guide />
        {/* Not in another app's browser: nothing kept there is there for long, and the card at the bottom says where to go. */}
        {!IN_APP && (
          <>
            {/* /settings#offline: from a study card whose sound wouldn't load. */}
            <div id="offline" className="scroll-mt-4">
              <OfflineAudio />
            </div>
            <HomeScreen signedIn={!!me} />
          </>
        )}
        <PrivacySettings />
        <TellAFriend />
        <HelpRow />
        <Backup />
        {/* Admin only, so it stays English. */}
        {(me?.isAdmin || adminHere()) && (
          <Group title="Admin">
            <Link to="/admin" className="flex min-h-14 items-center gap-3 px-4 py-2.5 text-[16px]">
              <span className="flex-1">Dashboard</span>
              <ChevronRight size={18} className="text-muted" aria-hidden />
            </Link>
          </Group>
        )}
      </div>
      <TrustLinks />
      <p className="mt-2 text-center text-[13px] text-muted">
        <span lang="en">{APP_NAME}</span>
        {deck && ` ${t.footer(deck.version.slice(0, 7), num(deck.notes.length))}`} {appVersion(__APP_BUILD__)}
      </p>
      {/* The other app, once, quietly: for passing it on (decisions/0007). */}
      {OTHER_APP_ON && (
        <p className="text-center text-[13px] text-muted">
          {t.otherApp.lead}{' '}
          <a href={otherAppUrl()} className="inline-block py-3 font-medium text-accent underline-offset-2 hover:underline">
            <span lang="en">{t.otherApp.name}</span>
          </a>{' '}
          {t.otherApp.what}
        </p>
      )}
    </div>
  )
}
