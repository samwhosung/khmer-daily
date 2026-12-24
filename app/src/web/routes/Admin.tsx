// The maintainer's dashboard: what needs an answer, who came and stayed, what people write, hard cards, problems and
// the server. Lazy-loaded, so learners never download it; the server answers 404 to anyone else.
// English in both apps.
import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, TriangleAlert } from 'lucide-react'
import type { AdminOverview } from '@shared/api'
import { deckFile } from '@shared/content'
import { api, ApiError } from '../lib/api'
import { useMe } from '../lib/auth'
import { ScreenTitle } from '../components/AppShell'
import { Accounts } from '../components/admin/Accounts'
import { Tile, type View } from '../components/admin/bits'
import { Checks } from '../components/admin/Checks'
import { Helpers } from '../components/admin/Helpers'
import { useDecks } from '../components/admin/CardLabel'
import { Firsts, Paces } from '../components/admin/Firsts'
import { Hardest } from '../components/admin/Hardest'
import { Inbox } from '../components/admin/Inbox'
import { Problems } from '../components/admin/Problems'
import { Recordings } from '../components/admin/Recorders'
import { Server } from '../components/admin/Server'
import { fullWeek, Levels, Usage } from '../components/admin/Usage'
import { Card } from '../components/ui/Card'
import { IconButton } from '../components/ui/IconButton'
import { Segmented } from '../components/ui/Segmented'
import { ago } from '../components/ui/format'
import { useScrollToTop } from '../components/ui/useScrollToTop'

/** Settings shows its Dashboard link on browsers that have opened this page as an admin. */
function rememberAdmin(on: boolean) {
  try {
    if (on) localStorage.setItem('kd-admin', '1')
    else localStorage.removeItem('kd-admin')
  } catch {
    // Storage blocked: Settings just won't show the link here.
  }
}

function NeedsYou({ needs }: { needs: string[] }) {
  return (
    <section aria-label="Needs you" className="mb-4 rounded-card bg-again-soft px-4 py-3.5 text-again">
      <h2 className="flex items-center gap-2 text-[16px] font-bold">
        <TriangleAlert size={18} aria-hidden /> Needs you
      </h2>
      <ul className="mt-1.5 space-y-1.5 text-[15px] leading-snug">
        {needs.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </section>
  )
}

export default function Admin() {
  useScrollToTop()
  const { me } = useMe()
  const decks = useDecks()
  const [view, setView] = useState<View>('both')
  const [data, setData] = useState<AdminOverview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [denied, setDenied] = useState(false)
  /** Refresh loads the inbox again too. */
  const [round, setRound] = useState(0)

  // The server decides: an admin account, or this browser opened the admin link (an httpOnly cookie).
  const load = useCallback(() => {
    setLoading(true)
    api<AdminOverview>('/api/admin/overview')
      .then(
        (d) => {
          // An older server (after a rollback) leaves out half of what this page shows.
          if (!d.needs) return setError('The server runs another version of the app. Reload this page.')
          setData(d)
          setError(null)
          setDenied(false)
          rememberAdmin(true)
        },
        (e: unknown) => {
          if (e instanceof ApiError && e.status === 404) {
            setDenied(true)
            rememberAdmin(false)
          } else setError(e instanceof Error ? e.message : String(e))
        },
      )
      .finally(() => setLoading(false))
  }, [])
  useEffect(() => {
    load()
  }, [me?.isAdmin, load])

  const onCount = useCallback((change: number) => setData((d) => d && { ...d, flags: { open: Math.max(0, d.flags.open + change) } }), [])

  if (denied) {
    return (
      <div className="animate-rise">
        <ScreenTitle>Admin</ScreenTitle>
        <Card className="p-4 text-[15px] text-muted">Only the person who runs the app sees anything here. If that’s you, open your admin link once in this browser, or sign in with the admin account.</Card>
      </div>
    )
  }

  const week = data && fullWeek(data, view)
  return (
    <div className="animate-rise">
      <div className="flex items-start justify-between gap-3">
        <ScreenTitle sub={data ? `Updated ${ago(data.generatedAt)}` : error ? undefined : 'Loading…'}>Admin</ScreenTitle>
        <IconButton
          label="Refresh"
          className="mt-5"
          tone="soft"
          disabled={loading}
          onClick={() => {
            load()
            setRound((r) => r + 1)
          }}
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : undefined} />
        </IconButton>
      </div>
      {error && <Card className="mb-4 p-4 text-[15px] text-again">{error}</Card>}
      {data && week && (
        <>
          {data.needs.length > 0 && <NeedsYou needs={data.needs} />}
          <Segmented
            label="App"
            value={view}
            onChange={setView}
            className="mb-4 flex w-full"
            options={[
              { value: 'both', label: 'Both' },
              { value: 'km', label: 'Khmer' },
              { value: 'en', label: 'English' },
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            <Tile value={week.perDay.toLocaleString()} label={`Phones a day, last full week (${week.installed} on the Home Screen)`} />
            <Tile value={week.remembered} label="Remembered, last full week" />
            <Tile value={`${data.accounts.active7.toLocaleString()} / ${data.accounts.total.toLocaleString()}`} label="Accounts active 7 days / all" />
            <Tile
              value={data.flags.open.toLocaleString()}
              label="In the inbox"
              onClick={() => document.getElementById('inbox')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            />
          </div>
          <Firsts data={data} view={view} />
          <Paces data={data} view={view} />
          <Usage data={data} view={view} />
          <Levels data={data} view={view} />
          <Inbox key={round} view={view} decks={decks} onCount={onCount} />
          <Hardest data={data} view={view} decks={decks} />
          <Problems data={data} view={view} />
          <Recordings deck={decks[deckFile('km')] ?? null} />
          <Checks key={`checks-${round}`} view={view} />
          <Helpers key={`helpers-${round}`} />
          <Accounts data={data} />
          <Server data={data} />
        </>
      )}
    </div>
  )
}
