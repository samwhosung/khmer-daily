import { useEffect, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { BarChart3, BookOpen, Settings, Sun } from 'lucide-react'
import { cn } from '../lib/cn'
import { APP_NAME } from '../lib/course'
import { useT } from '../lib/i18n'
import { IntroSheet } from './intro/IntroSheet'
import { useSettled } from './ui/ActionBar'

const tabs = [
  { to: '/', key: 'today', icon: Sun, end: true },
  { to: '/phrases', key: 'phrases', icon: BookOpen },
  { to: '/stats', key: 'stats', icon: BarChart3 },
  { to: '/settings', key: 'settings', icon: Settings },
] as const

/**
 * Tabbed layout for the main screens. Bottom bar on phones, top bar on wide screens. It takes no taps in its first
 * moment: the second tap of a double tap on a session's "Done" mustn't start what lies under it on Today.
 */
export function AppShell() {
  const t = useT('common')
  const { pathname } = useLocation()
  const tab = tabs.find((x) => x.to !== '/' && pathname.startsWith(x.to))
  const title = tab ? `${t.nav[tab.key]} · ${APP_NAME}` : APP_NAME
  const settled = useSettled('opened')
  useEffect(() => {
    document.title = title
    return () => void (document.title = APP_NAME)
  }, [title])
  return (
    <div className={cn('flex min-h-full flex-col', !settled && 'pointer-events-none')}>
      <header className="sticky top-0 z-30 hidden border-b border-line bg-bg sm:block">
        <nav className="mx-auto flex h-14 max-w-2xl items-center gap-1 px-4">
          <span lang="en" className="mr-auto text-[17px] font-bold tracking-tight">
            {APP_NAME.replace(/\S+$/, '')}
            <span className="text-accent">{APP_NAME.match(/\S+$/)}</span>
          </span>
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={'end' in tab}
              className={({ isActive }) =>
                // 33 px tall, 45 to the finger.
                cn('relative rounded-full px-3.5 py-1.5 text-[14px] font-medium transition-colors after:absolute after:inset-x-0 after:-inset-y-1.5', isActive ? 'bg-surface-2 text-fg' : 'text-muted hover:text-fg')
              }
            >
              {t.nav[tab.key]}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-28 pt-safe max-sm:khmer:pb-32 sm:pb-10">
        <Outlet />
      </main>
      {/* Solid: without the blur, which old phones don't draw, the text under it mixed with the tabs' names. Gone while the phrase book's search is in use: some browsers push it up on top of the keyboard, over the results. */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg pb-safe sm:hidden [body:has([data-searching])_&]:hidden">
        <div className="mx-auto flex max-w-md">
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={'end' in tab}
              className={({ isActive }) =>
                cn('flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 py-1 text-center text-[11px] font-medium', isActive ? 'text-accent' : 'text-muted')
              }
            >
              <tab.icon size={22} strokeWidth={2} />
              {t.nav[tab.key]}
            </NavLink>
          ))}
        </div>
      </nav>
      <IntroSheet />
    </div>
  )
}

/** Standard screen heading. */
export function ScreenTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="pb-4 pt-6">
      <h1 className="text-[28px] max-[219px]:text-[22px] font-bold tracking-tight">{children}</h1>
      {sub && <p className="mt-1 text-[15px] text-muted">{sub}</p>}
    </div>
  )
}
