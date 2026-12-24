// A recorder's private link (/record/<token>): native Khmer speakers check the phrases of both apps, or
// record Khmer Daily's words and phrases, so learners hear real voices instead of the computer one. Full
// screen, outside the app shell (no intro, no level picker, no tabs); at Khmer Daily's address only. No
// account: the token in the address is the recorder's credential (src/server/routes/record.ts).
import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useParams, useSearchParams } from 'react-router'
import { LinkIcon, LoaderCircle, RefreshCw } from 'lucide-react'
import type { RecorderState } from '@shared/api'
import { APP_COURSE } from '../lib/app'
import { useFullDeck } from '../lib/content'
import { getRecorder, RecApiError } from '../lib/recordApi'
import { buildRecordQueue, type StatusMap } from '../lib/recordQueue'
import { Check } from '../components/record/Check'
import { RecordEngine, TakePlayer } from '../components/record/engine'
import { Landing } from '../components/record/Landing'
import { Session } from '../components/record/Session'
import { Start, type Task } from '../components/record/Start'
import { CONSENT_VERSION, S } from '../components/record/strings'
import { BiButton, BiText } from '../components/record/ui'
import { UploadQueue, type PendingUpload } from '../components/record/uploads'

// Which text about their voice they agreed to (its date): another one is shown first (strings.ts).
const welcomedKey = (token: string) => `kd-rec-welcomed:${token.slice(0, 8)}`
function welcomed(token: string): boolean {
  try {
    return localStorage.getItem(welcomedKey(token)) === CONSENT_VERSION
  } catch {
    return false
  }
}
function markWelcomed(token: string) {
  try {
    localStorage.setItem(welcomedKey(token), CONSENT_VERSION)
  } catch {
    // shown again next visit: harmless
  }
}

type Load = { state: 'loading' } | { state: 'ready'; rec: RecorderState; pending: PendingUpload[] } | { state: 'gone' } | { state: 'failed' }

export default function Record() {
  if (APP_COURSE !== 'km') return <Navigate to="/" replace />
  return <RecordScreen />
}

function RecordScreen() {
  const { token = '' } = useParams()
  // In the address, so the phone's Back returns to the first screen.
  const [params, setParams] = useSearchParams()
  const task = params.get('do')
  const pick = (t: Task | null) => {
    setParams(t ? { do: t } : {}, { replace: !t })
    scrollTo(0, 0)
  }
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [attempt, setAttempt] = useState(0)

  // One mic engine, one player and one upload queue per link, for the screen's lifetime.
  const [engine] = useState(() => new RecordEngine())
  const [player] = useState(() => new TakePlayer())
  const [queue, setQueue] = useState<UploadQueue | null>(null)
  // On leaving: mic off, AudioContext closed, audio element dropped. Both come back on the next
  // tap, so StrictMode's mount-unmount-mount (and back/forward) leaves nothing open.
  useEffect(() => () => engine.closeContext(), [engine])
  useEffect(() => () => player.release(), [player])

  useEffect(() => {
    document.title = 'Khmer Daily'
    // Keep the private link out of any Referer.
    const meta = document.createElement('meta')
    meta.name = 'referrer'
    meta.content = 'no-referrer'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])

  useEffect(() => {
    const q = new UploadQueue(token)
    setQueue(q)
    return () => q.dispose()
  }, [token])

  // Back from recording: what they've done since counts when they go on.
  const was = useRef(task)
  useEffect(() => {
    if (was.current === 'record' && task !== 'record') setAttempt((a) => a + 1)
    was.current = task
  }, [task])

  useEffect(() => {
    if (!queue) return
    let alive = true
    setLoad({ state: 'loading' })
    Promise.all([getRecorder(token), queue.init()])
      .then(([rec, pending]) => alive && setLoad({ state: 'ready', rec, pending }))
      .catch((e: unknown) => alive && setLoad({ state: e instanceof RecApiError && e.status === 404 ? 'gone' : 'failed' }))
    return () => void (alive = false)
  }, [token, queue, attempt])

  if (load.state === 'gone')
    return (
      <Centered>
        <LinkIcon size={36} className="text-muted" />
        <BiText v={S.badLink} className="mt-4 items-center font-bold" km="text-[22px]" en="text-[14px] text-muted" />
        <BiText v={S.badLinkHelp} className="mt-2 items-center text-muted" km="text-[15px]" en="text-[13px]" />
      </Centered>
    )
  if (load.state === 'failed') return <Failed onRetry={() => setAttempt((a) => a + 1)} />
  if (load.state === 'loading' || !queue) return <Waiting />

  if (task === 'check') return <Check token={token} adult={load.rec.adult === true} player={player} queue={queue} onLeave={() => pick(null)} />
  if (task === 'record') return <Recording token={token} rec={load.rec} pending={load.pending} engine={engine} player={player} queue={queue} />
  return <Start name={load.rec.name} onPick={pick} />
}

interface RecordingProps {
  token: string
  rec: RecorderState
  pending: PendingUpload[]
  engine: RecordEngine
  player: TakePlayer
  queue: UploadQueue
}

function Recording({ token, rec, pending, engine, player, queue }: RecordingProps) {
  const { deck, error: deckError } = useFullDeck()
  const [intro, setIntro] = useState(() => !welcomed(token))
  // Only what the app plays in this recorder's voice (a woman isn't asked for his lines).
  const { voice } = rec
  const adult = rec.adult === true
  const items = useMemo(() => (deck ? buildRecordQueue(deck, voice, adult) : []), [deck, voice, adult])
  const initial = useMemo<StatusMap>(() => {
    const map: StatusMap = { ...rec.items }
    // Unsent from an earlier visit: counts as done here; it goes up in the background.
    for (const p of pending) if (p.kind !== 'check') map[p.key] = p.kind === 'clip' ? { status: 'ok' } : { status: 'skipped', reason: p.reason }
    return map
  }, [rec, pending])

  if (deckError && !deck) return <Failed onRetry={() => location.reload()} />
  if (!deck) return <Waiting />
  if (intro)
    return (
      <Landing
        name={rec.name}
        engine={engine}
        player={player}
        onStart={() => {
          markWelcomed(token)
          player.stop()
          setIntro(false)
          scrollTo(0, 0)
        }}
      />
    )

  return <Session token={token} voice={voice} items={items} initial={initial} engine={engine} player={player} queue={queue} />
}

const Failed = ({ onRetry }: { onRetry: () => void }) => (
  <Centered>
    <BiText v={S.loadFailed} className="items-center" km="text-[17px]" en="text-[13px] text-muted" />
    <BiButton v={S.retry} variant="primary" className="mt-6" icon={<RefreshCw size={18} />} onClick={onRetry} />
  </Centered>
)

const Waiting = () => (
  <Centered>
    <LoaderCircle size={32} className="animate-spin text-accent" />
    <BiText v={S.loading} className="mt-3 items-center text-muted" en="text-[12px]" />
  </Centered>
)

function Centered({ children }: { children: React.ReactNode }) {
  return <main className="flex min-h-full flex-col items-center justify-center px-6 text-center">{children}</main>
}
