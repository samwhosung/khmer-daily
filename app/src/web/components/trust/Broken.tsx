// When something goes wrong for good: one calm screen in the app's language, with a way on. These
// render outside everything that may be broken: no router, no phrases, nothing from storage.
import { Component, useEffect, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useRouteError } from 'react-router'
import { deckStore } from '../../lib/content'
import { useT } from '../../lib/i18n'
import { useStore } from '../../lib/store'
import { errorLine, freshStart, isMissingCode, isReloading, reloadForMissingCode } from '../../lib/trouble'
import { FeedbackSheet } from '../settings/FeedbackSheet'
import { Button } from '../ui/Button'
import { Loading } from './Loading'

function Screen({ emoji, title, children, detail }: { emoji: string; title: string; children: ReactNode; detail: string }) {
  const t = useT('trust').broken
  const [telling, setTelling] = useState(false)
  const [busy, setBusy] = useState(false)
  return (
    <main role="alert" className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-bg px-6 py-10 text-center">
      <div aria-hidden className="text-[44px]">
        {emoji}
      </div>
      <h1 className="mt-3 text-[24px] font-bold tracking-tight text-balance">{title}</h1>
      <div className="mt-2 flex flex-col gap-2 text-[16px] text-muted text-balance">{children}</div>
      <div className="mt-7 flex w-full max-w-xs flex-col gap-2">
        <Button
          size="lg"
          block
          loading={busy}
          onClick={() => {
            setBusy(true)
            void freshStart()
          }}
        >
          {t.reload}
        </Button>
        {/* If it's this one page that breaks, reloading it won't help. A plain link: a fresh start too. */}
        {location.pathname !== '/' && (
          <a href="/" className="inline-flex h-11 items-center justify-center rounded-full bg-surface-2 px-5 text-[15px] font-semibold">
            {t.today}
          </a>
        )}
        <Button variant="ghost" block onClick={() => setTelling(true)}>
          {t.tell}
        </Button>
      </div>
      <FeedbackSheet open={telling} onClose={() => setTelling(false)} detail={detail} />
    </main>
  )
}

/** A screen crashed, or its code didn't arrive. (Reported by main.tsx, where React hands in every error.) */
export function Broken({ error }: { error: unknown }) {
  const t = useT('trust').broken
  const code = isMissingCode(error)
  // Vite usually says so first and the page is already on its way; Safari and old cached pages may not.
  const [gone] = useState(() => isReloading() || (code && reloadForMissingCode()))
  if (gone) return <Loading />
  return (
    <Screen emoji={code ? '📶' : '🩹'} title={code ? t.codeTitle : t.title} detail={errorLine(error)}>
      <p>{code ? t.codeBody : t.body}</p>
    </Screen>
  )
}

/**
 * For the router: whatever a screen throws ends here (App.tsx). When it was the phrases (one came out
 * of a deploy damaged) and repaired ones arrive, the screen comes back by itself: the damaged copy on the
 * phone is always shown first, so a reload alone would only break again.
 */
export function RouteBroken() {
  const error = useRouteError()
  const navigate = useNavigate()
  const at = useLocation()
  const version = useStore(deckStore).deck?.version
  const [broke] = useState(version)
  useEffect(() => {
    if (version && version !== broke) navigate(at, { replace: true })
  }, [version, broke, navigate, at])
  return <Broken error={error} />
}

/** The same for what isn't a route: the start of the app, before there is one. */
export class Boundary extends Component<{ children: ReactNode }, { error: unknown; broken: boolean }> {
  state = { error: null as unknown, broken: false }
  static getDerivedStateFromError(error: unknown) {
    return { error, broken: true }
  }
  render() {
    return this.state.broken ? <Broken error={this.state.error} /> : this.props.children
  }
}

/**
 * The browser refuses storage (or it's broken): nothing he does would last, and someone who has been
 * learning for months would see an app without his progress. So it stops here and says why.
 */
export function NoStorage({ error }: { error: unknown }) {
  const t = useT('trust').storage
  return (
    <Screen emoji="🗄️" title={t.title} detail={errorLine(error)}>
      <p>{t.body}</p>
      <p>{t.what}</p>
    </Screen>
  )
}
