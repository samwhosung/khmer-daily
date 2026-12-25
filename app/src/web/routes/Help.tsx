// /help: anybody who speaks Khmer checks phrases for a minute, without an account or a name (decisions/0022).
// People land here from a post or a friend's message, mostly in Facebook's own browser on a slow phone: so the
// first screen needs nothing from the server, and the phrases come a few at a time (server/routes/help.ts)
// instead of whole decks. At Say Khmer's address only, like the recorders' links.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { HelpPile } from '@shared/checkQueue'
import type { CheckState, HelpInfo } from '@shared/checks'
import type { Course } from '@shared/content'
import { AskName } from '../components/help/AskName'
import { HelpLanding } from '../components/help/HelpLanding'
import { SendOn, TellFriend } from '../components/help/SendOn'
import { forFriend, H, thanksFor } from '../components/help/strings'
import { checkInput, Loading, Run } from '../components/record/Check'
import { C } from '../components/record/checkStrings'
import { TakePlayer } from '../components/record/engine'
import type { Bi } from '../components/record/strings'
import { BiText } from '../components/record/ui'
import { UploadQueue } from '../components/record/uploads'
import { useTapGuard } from '../components/ui/ActionBar'
import { APP_COURSE } from '../lib/app'
import { otherAppUrl } from '../lib/course'
import { helperToken, keepHelped, keepHelper } from '../lib/helper'
import { getHelp, getPile, newHelper, RecApiError } from '../lib/recordApi'

/** "Thank you, ten more?" after so many. */
const TEN = 10

export default function Help() {
  if (APP_COURSE !== 'km') return <Elsewhere />
  return <HelpScreen />
}

/** The server sends people on by itself; this is for a phone whose offline copy answers first. */
function Elsewhere() {
  useEffect(() => location.replace(`${otherAppUrl()}help?app=en`), [])
  return null
}

function HelpScreen() {
  // In the address, so the phone's Back returns to the first screen.
  const [params, setParams] = useSearchParams()
  const asked = params.get('p') ?? undefined
  const course: Course = asked ? (asked.startsWith('en-') ? 'en' : 'km') : params.get('app') === 'en' ? 'en' : 'km'
  const checking = params.get('do') === 'check'
  const [token, setToken] = useState(helperToken)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Bi | null>(null)
  const [off, setOff] = useState(false)
  /** Counts up when the server has made this browser's link once more. */
  const [link, setLink] = useState(0)
  const renewed = useRef(false)
  /** Here and not with the phrases: what waits to be sent goes on when they are back on the first screen. */
  const [queue, setQueue] = useState<UploadQueue | null>(null)
  useEffect(() => {
    if (!token) return
    const q = new UploadQueue(token)
    let alive = true
    void q.init().then(() => alive && setQueue(q))
    return () => {
      alive = false
      q.dispose()
      setQueue(null)
    }
  }, [token, link])
  const [info, setInfo] = useState<HelpInfo | null>(null)

  useEffect(() => {
    document.title = 'Say Khmer'
    getHelp().then(setInfo, () => {}) // only numbers: without them the page is complete too
  }, [])

  const show = (on: boolean) => {
    setParams(
      (p) => {
        if (on) p.set('do', 'check')
        else p.delete('do')
        return p
      },
      { replace: !on },
    )
    scrollTo(0, 0)
  }
  const makeLink = async (gone?: string) => {
    const made = await newHelper(gone)
    keepHelper(made.token)
    setToken(made.token)
  }
  const failed = (e: unknown) => setProblem(e instanceof RecApiError && e.status === 429 ? H.full : H.failed)
  const start = async () => {
    if (busy || off) return
    setBusy(true)
    setProblem(null)
    renewed.current = false
    try {
      if (!token) await makeLink()
      show(true)
    } catch (e) {
      failed(e)
    } finally {
      setBusy(false)
    }
  }
  /** We have switched their link off. Or it is gone, since nobody had answered with it: they get it again, once. */
  const lost = (off: boolean) => {
    if (off) {
      setProblem(C.revoked)
      setOff(true)
    } else if (renewed.current) {
      setProblem(H.failed)
      show(false)
    } else {
      renewed.current = true
      makeLink(token ?? undefined).then(
        () => setLink((n) => n + 1),
        (e: unknown) => {
          failed(e)
          show(false)
        },
      )
    }
  }

  if (checking && token && !off) return !queue ? <Loading failed={false} onRetry={() => {}} onLeave={() => show(false)} /> : <Checking key={`${token}${link}`} token={token} queue={queue} first={course} asked={asked} onLeave={() => show(false)} onLost={lost} />
  return <HelpLanding info={info} asked={!!asked} busy={busy} problem={problem} onStart={() => void start()} />
}

function Checking({ token, queue, first, asked, onLeave, onLost }: { token: string; queue: UploadQueue; first: Course; asked?: string; onLeave: () => void; onLost: (off: boolean) => void }) {
  const [course, setCourse] = useState(first)
  const [pile, setPile] = useState<(HelpPile & { course: Course; askedFor: number }) | null>(null)
  /** What an earlier visit left unsent. */
  const [unsent] = useState(() => queue.waitingChecks())
  const [mine, setMine] = useState<CheckState['mine']>(() => Object.fromEntries(unsent.map((p) => [p.key, { verdict: p.check.verdict, at: p.at }])))
  const [failed, setFailed] = useState(false)
  const [round, setRound] = useState(0)
  const [player] = useState(() => new TakePlayer())
  /** Answered on this visit, whether the server has it yet or not; and before. */
  const done = useRef(new Set<string>())
  const before = useRef(new Set(unsent.map((p) => p.key)))
  const lost = useRef(onLost)
  useEffect(() => void (lost.current = onLost))
  useEffect(() => () => player.release(), [player])

  // Asked once: a second pile, or the other app's, is an ordinary one.
  const wanted = course === first && round === 0 ? asked : undefined
  useEffect(() => {
    let alive = true
    setPile(null)
    setFailed(false)
    getPile(token, course, wanted).then(
      (p) => {
        if (!alive) return
        // The friend's phrase is asked even if they had answered it some other day.
        const items = p.items.filter((i) => !done.current.has(i.key) && (i.noteId === wanted || !before.current.has(i.key)))
        setMine((m) => ({ ...p.mine, ...m }))
        setPile({ ...p, items, course, askedFor: items.filter((i) => i.noteId === wanted).length })
      },
      (e: unknown) => {
        if (!alive) return
        if (e instanceof RecApiError && (e.status === 404 || e.status === 410)) lost.current(e.status === 410)
        else setFailed(true)
      },
    )
    return () => void (alive = false)
  }, [token, course, wanted, round])

  const answers = Object.keys(mine).length
  useEffect(() => {
    if (pile) keepHelped(answers)
  }, [pile, answers])

  const again = useCallback(() => {
    setPile(null)
    setRound((r) => r + 1)
  }, [])
  if (!pile || pile.course !== course) return <Loading failed={failed} onRetry={again} onLeave={onLeave} />

  const { askedFor } = pile
  return (
    <Run
      key={`${course}${round}`}
      course={course}
      list={() => pile.items}
      mine={mine}
      player={player}
      queue={queue}
      onAnswer={(item, given) => {
        done.current.add(item.key)
        queue.addCheck(item.key, checkInput(item, given))
        setMine((m) => ({ ...m, [item.key]: { verdict: given.verdict, at: Date.now() } }))
      }}
      onLeave={onLeave}
      top={
        <OtherApp
          v={course === 'km' ? H.toEnglish : H.toKhmer}
          onClick={() => {
            player.stop()
            setPile(null)
            setCourse(course === 'km' ? 'en' : 'km')
          }}
        />
      }
      // A friend asked about one phrase: that was it, unless they'd like to go on. Else ten of today's, also for who was interrupted.
      place={(at, before) => (at < askedFor ? [at + 1, askedFor] : [((askedFor ? at - askedFor : before + at) % TEN) + 1, TEN])}
      onEnd={again}
      restWords={(given) => thanksFor(course, given.slice(-TEN))}
      restFirst={(given) => {
        const text = asked && given.length <= askedFor && forFriend(pile.items, given)
        return text ? <TellFriend text={text} noteId={asked} /> : null
      }}
      restNote={
        <>
          <SendOn />
          <AskName token={token} answers={answers} />
        </>
      }
      words={{ goOn: askedFor ? H.moreAfterOne : H.more, refused: H.refused, doneBody: H.done }}
    />
  )
}

/** Under the thank-you: to the other app's phrases. */
function OtherApp({ v, onClick }: { v: Bi; onClick: () => void }) {
  const tap = useTapGuard('other')
  return (
    <button type="button" {...tap(onClick)} className="mt-5 min-h-11 w-full py-1 font-medium text-accent">
      <BiText v={v} className="items-center" km="text-[15px] leading-relaxed" en="text-[12.5px]" />
    </button>
  )
}
