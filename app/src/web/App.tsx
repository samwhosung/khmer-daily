import { lazy, Suspense, use, useSyncExternalStore, type ReactNode } from 'react'
import { createBrowserRouter, Navigate, RouterProvider, type RouteObject } from 'react-router'
import { AccountSheets } from './components/account/AccountSheets'
import { AppShell } from './components/AppShell'
import { EMERGENCY } from './components/phrases/EmergencyNumbers'
import { UpdatePrompt } from './components/settings/UpdatePrompt'
import { Boundary, NoStorage, RouteBroken } from './components/trust/Broken'
import { Loading } from './components/trust/Loading'
import { Notices } from './components/trust/Notices'
import { settleAdult } from './lib/adult'
import { APP_COURSE } from './lib/app'
import { requestPersistence } from './lib/db'
import { checkRoomAtStart, eventLog, loadEvents } from './lib/events'
import { loadSession } from './lib/session'
import { startMarks } from './lib/marks'
import { saveBasicSounds } from './lib/nextSounds'
import { startProblems } from './lib/problems'
import { startDailyReports } from './lib/report'
import { loadSettings } from './lib/settings'
import { settleMinutes } from './lib/settleMinutes'
import { startSync } from './lib/sync'
import { trouble, watchMissingCode } from './lib/trouble'
import { watchZoom } from './lib/zoomed'
import Today from './routes/Today'
import Study from './routes/Study'
import Drill from './routes/Drill'
import LevelCheck from './routes/LevelCheck'
import Phrases from './routes/Phrases'
import Phrase from './routes/Phrase'
import Stats from './routes/Stats'
import Settings from './routes/Settings'
import Packs from './routes/Packs'
import Pack from './routes/Pack'
import Comebacks from './routes/play/Comebacks'
import Mix from './routes/play/Mix'
import Part, { PartOne } from './routes/play/Part'
import Pictures from './routes/play/Pictures'
import WarmUp from './routes/play/WarmUp'
import { useDocumentLang } from './lib/course'

// Only the admin ever opens it: its own chunk, never downloaded by learners.
const Admin = lazy(() => import('./routes/Admin'))
// Sounds (reached from a row on Today): their own chunks too. The precache keeps them offline.
const Sounds = lazy(() => import('./routes/Sounds'))
const SoundGuideRoute = lazy(() => import('./routes/Sounds').then((m) => ({ default: m.SoundGuideRoute })))
const SoundDrill = lazy(() => import('./routes/SoundDrill'))
// Record mode: native speakers recording the deck from a private link. Its own chunk; Khmer Daily only.
const Record = lazy(() => import('./routes/Record'))
// Anybody who speaks Khmer checks phrases for a minute. Its own chunk too: strangers land on it from a post.
const Help = lazy(() => import('./routes/Help'))
// Who is behind the app, and what it keeps: long texts, rarely read.
const About = lazy(() => import('./routes/About'))
const Privacy = lazy(() => import('./routes/About').then((m) => ({ default: m.Privacy })))
const later = (el: ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>

watchMissingCode()
watchZoom()

// Screens place the scroll themselves (useScrollToTop; the phrasebook remembers its spot and brings
// the last phrase swiped to into view). The browser's own restore on Back would undo that.
if (typeof history !== 'undefined' && 'scrollRestoration' in history) history.scrollRestoration = 'manual'

/** Whatever a screen throws ends on one calm page instead of the router's own (components/trust/Broken). */
const withErrorScreen = (children: RouteObject[]): RouteObject[] => [{ errorElement: <RouteBroken />, children }]

const router = createBrowserRouter(withErrorScreen([
  // No sign-in wall: the app works on its own and sync is optional (Settings). Old links land on Today.
  { path: '/welcome', element: <Navigate to="/" replace /> },
  { path: '/study', element: <Study /> },
  { path: '/drill/:kind', element: <Drill /> },
  { path: '/drill/:kind/say', element: <Drill say /> },
  // Sounds, the pronunciation coach: each route goes home where it's off (SOUNDS_ON).
  { path: '/drill/sounds', element: later(<SoundDrill />) },
  { path: '/drill/sounds/:id', element: later(<SoundDrill />) },
  { path: '/sounds', element: later(<Sounds />) },
  { path: '/sounds/:id', element: later(<SoundGuideRoute />) },
  { path: '/play/comebacks', element: <Comebacks /> },
  { path: '/play/pictures', element: <Pictures /> },
  { path: '/play/mix', element: <Mix /> },
  { path: '/play/part', element: <Part /> },
  { path: '/play/part/:id', element: <PartOne /> },
  { path: '/packs', element: <Packs /> },
  { path: '/packs/:id', element: <Pack /> },
  { path: '/packs/:id/warm-up', element: <WarmUp /> },
  { path: '/level-check', element: <LevelCheck /> },
  // Was a page of its own until December 2026: links to it still lead to the numbers. English Daily has no such theme.
  { path: '/emergency', element: <Navigate to={APP_COURSE === 'km' ? `/phrases?theme=${EMERGENCY}` : '/'} replace /> },
  // Outside the shell: no tabs, intro or level picker. On English Daily it sends you home.
  { path: '/record/:token', element: later(<Record />) },
  { path: '/help', element: later(<Help />) },
  {
    element: <AppShell />,
    children: [
      { index: true, element: <Today /> },
      { path: 'phrases', element: <Phrases /> },
      { path: 'phrases/:noteId', element: <Phrase /> },
      { path: 'stats', element: <Stats /> },
      { path: 'settings', element: <Settings /> },
      { path: 'about', element: later(<About />) },
      { path: 'privacy', element: later(<Privacy />) },
      {
        path: 'admin',
        element: later(<Admin />),
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]))

// Local state (the sync account if any, settings, the review log) loads from IndexedDB
// before the first render (~tens of ms), so screens never flash defaults.
// If IndexedDB can't be opened, the app stops and says so (NoStorage): an empty log in its place would
// show someone who has been learning for months an app without his progress.
let refused: { error: unknown } | null = null
const boot = Promise.all([loadSession(), loadSettings(), loadEvents()])
  .then(() => {
    settleAdult()
    settleMinutes()
  })
  .catch((e: unknown) => {
    trouble('storage', e)
    // The log was read, so only writing fails (a full phone): he can go on, and hears about it (Notices).
    if (!eventLog.get().loaded) refused = { error: e }
  })
  .then(() => {
    if (refused) return
    startSync()
    void checkRoomAtStart()
  })
void boot.then(() => (eventLog.get().events.length ? requestPersistence() : undefined))
// Whoever records or checks isn't a learner: nothing anonymous is sent from those pages, and no sounds are saved.
const recording = typeof location !== 'undefined' && /^\/(record\/|help$)/.test(location.pathname)
if (!recording) {
  void boot.then(startDailyReports)
  void startMarks(boot)
  startProblems()
  void boot.then(saveBasicSounds)
}

function Routes() {
  use(boot)
  useDocumentLang()
  // Record mode keeps nothing but its unsent clips, and says itself when it can't.
  if (refused && !recording) return <NoStorage error={refused.error} />
  return (
    <>
      <RouterProvider router={router} />
      <AccountSheets />
    </>
  )
}

/**
 * In the middle of something: the screens without tabs, where a message at the top lies on the way out, Undo and the rest.
 * Not a recorder's link: they never leave that page, so a new version would never reach them.
 */
const isBusy = () => /^\/(study|play|drill|level-check|packs\/[^/]+\/warm-up)\b/.test(router.state.location.pathname)
const pathNow = () => router.state.location.pathname
const onNavigate = (changed: () => void) => router.subscribe(changed)

export default function App() {
  const busy = useSyncExternalStore(onNavigate, isBusy)
  const path = useSyncExternalStore(onNavigate, pathNow)
  return (
    <>
      <Boundary>
        <Suspense fallback={null}>
          <Routes />
        </Suspense>
      </Boundary>
      {/* Outside the boundary: a new version may be what fixes a broken screen. */}
      <UpdatePrompt busy={busy} />
      <Notices path={path} />
    </>
  )
}
