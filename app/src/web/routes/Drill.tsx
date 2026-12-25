import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { Check, Flag, X } from 'lucide-react'
import type { Deck, DrillPrice } from '@shared/content'
import { playAudio, prefetch, stopAudio } from '../lib/audio'
import { cn } from '../lib/cn'
import { useDeck } from '../lib/content'
import { useFace } from '../lib/course'
import { DRILL_SETS, drillPool, drillSets, fullForm, makeRounds, type DrillRound, type DrillSet } from '../lib/drill'
import { useT } from '../lib/i18n'
import { usePlayData } from '../lib/play/data'
import { useSettings } from '../lib/settings'
import { useTapGuard } from '../components/ui/ActionBar'
import { OnceMore } from '../components/HearRow'
import { Button } from '../components/ui/Button'
import { NumberSwitches } from '../components/play/NumberSwitches'
import { Waiting } from '../components/play/PlayGate'
import { SayNumbers } from '../components/play/SayNumbers'
import { CueLine } from '../components/study/CardCue'
import { FlagSheet } from '../components/study/FlagSheet'
import { SideHeading } from '../components/study/SideHeading'
import { TaskHead } from '../components/study/TaskHead'
import { IconButton } from '../components/ui/IconButton'
import { isTyping } from '../components/ui/keys'
import { PlayButton, SlowButton } from '../components/ui/PlayButton'
import { useFocusFirst } from '../components/ui/useFocusFirst'
import { useLeave } from '../components/ui/useLeave'
import { useScrollTo } from '../components/ui/useScrollTo'
import { useScrollToTop } from '../components/ui/useScrollToTop'
import { SoundTrouble } from '../components/study/SoundTrouble'

/**
 * The drill for prices (/drill/prices) and, where the deck has them, times and phone numbers:
 * hear one, pick it from four; or with /say see one and say it (components/play/SayNumbers.tsx). Ten rounds, a score, again or done.
 * Nothing is scheduled or synced; the round's audio is fetched up front, so it works offline.
 */
export default function Drill({ say = false }: { say?: boolean }) {
  const { kind } = useParams()
  const known = DRILL_SETS.find((k) => k === kind)
  return known ? <NumberDrill kind={known} say={say} /> : <Navigate to="/" replace />
}

function NumberDrill({ kind, say }: { kind: DrillSet; say: boolean }) {
  const t = useT('enapp').numbers
  const { backToToday } = useT('study')
  const navigate = useNavigate()
  const { deck } = useDeck()
  const words = usePlayData()?.met.words
  const [game, setGame] = useState(0)
  useScrollToTop(game)
  // Back to where he came from: Today, the numbers in the phrasebook, or a set.
  const exit = useLeave('/')
  useEffect(() => stopAudio, [])

  const kinds = useMemo(() => (deck ? drillSets(deck) : []), [deck])
  if (!deck) return <Waiting />
  // A typed or shared link to a drill this deck hasn't got: another one, if there is.
  if (kinds.length && !kinds.includes(kind)) return <Navigate to={`/drill/${kinds[0]}${say ? '/say' : ''}`} replace />
  if (!kinds.length)
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-bg px-8 text-center">
        <p className="max-w-xs text-[16px] text-muted">{t.missing}</p>
        <Button variant="secondary" onClick={() => navigate('/')}>
          {backToToday}
        </Button>
      </div>
    )
  if (!words) return <Waiting />
  const pool = drillPool(deck, kind, words)
  if (say) return <SayNumbers key={kind} deck={deck} pool={pool} kind={kind} kinds={kinds} />
  return <DrillSession key={`${kind}:${game}`} deck={deck} pool={pool} kind={kind} kinds={kinds} onAgain={() => setGame((g) => g + 1)} onDone={exit} />
}

function DrillSession({ deck, pool, kind, kinds, onAgain, onDone }: { deck: Deck; pool: DrillPrice[]; kind: DrillSet; kinds: DrillSet[]; onAgain: () => void; onDone: () => void }) {
  const { drill: t, numbers } = useT('enapp')
  const { targetLang } = useFace()
  // Dealt once: a deck that arrives in the middle doesn't deal again.
  const [rounds] = useState(() => makeRounds(pool))
  const [{ autoplay }] = useSettings()
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [missed, setMissed] = useState<DrillPrice[]>([])
  const [flagging, setFlagging] = useState(false)
  // With big phone text or the phone turned sideways the answer would be behind the button.
  const answerText = useScrollTo(picked !== null)
  const closeFlag = useCallback(() => setFlagging(false), [])
  const round: DrillRound | undefined = rounds[at]
  // On a phone turned sideways Next comes up where an answer was tapped, and the next answers where Next was.
  const tap = useTapGuard(`${at}:${picked !== null}`)
  const last = at === rounds.length - 1

  // Everything this game needs, straight away: no waiting between rounds, and no network needed after.
  useEffect(() => prefetch(rounds.flatMap((r) => [r.price.audio, r.price.audioSlow])), [rounds])
  // Each round says its price by itself (unless autoplay is off).
  useEffect(() => {
    if (round && autoplay) void playAudio(round.price.audio)
  }, [round, autoplay])

  const pick = useCallback(
    (i: number) => {
      if (!round || picked !== null) return
      setPicked(i)
      if (i !== round.answer) setMissed((m) => [...m, round.price])
    },
    [round, picked],
  )
  const next = useCallback(() => {
    if (picked === null) return
    stopAudio() // with automatic sound off, or on the score, nothing else would
    setPicked(null)
    setAt((a) => a + 1)
  }, [picked])

  // A button tapped keeps focus but mustn't swallow Space/Enter (they mean Next); one reached with Tab may.
  const tapped = useRef<Element | null>(null)
  useEffect(() => {
    const onPointer = (e: PointerEvent) => (tapped.current = e.target instanceof Element ? e.target.closest('button, a') : null)
    const onKey = (e: KeyboardEvent) => {
      if (flagging || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return
      if (e.key === 'Tab') tapped.current = null
      const k = e.key.toLowerCase()
      if ((k === ' ' || k === 'enter') && round) {
        const el = e.target instanceof HTMLElement ? e.target.closest('button, a') : null
        // An answer that's given has nothing left to do: there they mean Next too.
        if (el && el !== tapped.current && !(picked !== null && el.closest('[data-answers]'))) return // the focused control handles it
        e.preventDefault()
        if (!e.repeat) next()
      } else if (round && /^[1-4]$/.test(k)) pick(Number(k) - 1)
      else if (round && k === 'r') void playAudio(round.price.audio)
      else if (round && k === 's') void playAudio(round.price.audioSlow)
    }
    window.addEventListener('pointerdown', onPointer, true)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onPointer, true)
      window.removeEventListener('keydown', onKey)
    }
  }, [round, picked, next, pick, flagging])

  if (!round) return <DrillEnd kind={kind} kinds={kinds} missed={missed} total={rounds.length} onAgain={onAgain} onDone={onDone} />

  const answered = picked !== null
  const right = picked === round.answer
  const full = answered && fullForm(deck, round.price)
  return (
    <div className="fixed inset-0 flex flex-col bg-bg">
      <TaskHead task={null} tone="theirs">
      <header className="shrink-0 pt-safe">
        <div
          className="h-[3px] bg-surface-2"
          role="progressbar"
          aria-label={t.progress}
          aria-valuemin={0}
          aria-valuemax={rounds.length}
          aria-valuenow={at + (answered ? 1 : 0)}
        >
          <div
            className="h-full rounded-r-full bg-accent transition-[width] duration-300 ease-out"
            style={{ width: `${((at + (answered ? 1 : 0)) / rounds.length) * 100}%` }}
          />
        </div>
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-1 px-2">
          <IconButton label={t.end} onClick={onDone}>
            <X size={22} />
          </IconButton>
          <div className="flex-1 text-center text-[13px] text-muted tabular-nums">
            <span className="font-semibold text-fg">{numbers.name[kind]}</span> <span className="whitespace-nowrap">· {at + 1} / {rounds.length}</span>
          </div>
          {/* Only once answered: the sheet shows the romanization, which would give the price away. */}
          {answered ? (
            <IconButton label={numbers.flag[kind]} onClick={() => setFlagging(true)} className="animate-fade">
              <Flag size={19} />
            </IconButton>
          ) : (
            <span aria-hidden className="size-11" />
          )}
        </div>
      </header>
      </TaskHead>

      <main className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div key={at} data-price={round.price.id} className="mx-auto flex min-h-full max-w-md flex-col items-center px-5 pb-6 pt-2 animate-fade low:landscape:max-w-2xl">
          <SideHeading>{numbers.question[kind]}</SideHeading>
          {/* It stays for the whole first question: gone on the tap, the answers would jump from under his finger. */}
          {at === 0 && <NumberSwitches kind={kind} kinds={kinds} className="mb-5 short:mb-3" />}
          {/* Who's talking. Say English's only names the drill, which the bar on top does. Turned sideways, the choice above needs its room. */}
          {!round.price.ctx.includes(numbers.short[kind]) && (
            <CueLine className={cn(at === 0 && 'low:landscape:hidden')}>{round.price.ctx}</CueLine>
          )}
          {/* Side by side on a short phone, so the answer and its romanization fit without scrolling. */}
          <div className="mt-6 flex flex-col items-center gap-4 short:mt-4 short:flex-row short:gap-4">
            <PlayButton src={round.price.audio} size="xl" variant="ink" label={numbers.playAgain[kind]} className="short:size-20 tiny:size-16" />
            <SlowButton src={round.price.audioSlow} />
          </div>
          <SoundTrouble files={[round.price.audio, round.price.audioSlow]} className="-mb-4 mt-2" />

          {/* Turned sideways, the switch on top takes its place: the answers have to be in sight. */}
          <p className={cn('mt-6 text-[15px] text-muted short:mt-3', answered && 'invisible', at === 0 && 'low:landscape:hidden')} aria-hidden={answered}>
            {numbers.question[kind]}
          </p>
          <div data-answers role="group" aria-label={t.answers} className="mt-3 grid w-full grid-cols-2 gap-3 low:landscape:grid-cols-4">
            {round.options.map((o, i) => {
              const correct = i === round.answer
              return (
                <button
                  key={o.display}
                  type="button"
                  {...tap(() => pick(i))}
                  // Not `disabled`: the focus would be lost, and a screen reader starts again at the top. `pick` takes one answer.
                  {...(answered && { 'aria-disabled': true })}
                  className={cn(
                    'relative flex min-h-16 tiny:min-h-14 items-center justify-center rounded-2xl px-3 py-3 text-center text-[17px] font-semibold leading-tight text-balance tabular-nums transition-[background-color,opacity,box-shadow] duration-200 select-none',
                    !answered && 'bg-surface ring-1 ring-line hover:bg-surface-2 active:scale-[0.98]',
                    answered && correct && 'bg-good-soft text-fg ring-2 ring-good',
                    answered && !correct && i === picked && 'bg-again-soft text-fg ring-2 ring-again',
                    answered && !correct && i !== picked && 'bg-surface opacity-45 ring-1 ring-line',
                  )}
                >
                  {o.display}
                  {answered && (correct || i === picked) && (
                    <>
                      <span className="sr-only">{correct ? t.rightAnswer : t.yourAnswer}</span>
                      <span
                        aria-hidden
                        className={cn('absolute -right-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full text-bg ring-2 ring-bg', correct ? 'bg-good' : 'bg-again')}
                      >
                        {correct ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}
                      </span>
                    </>
                  )}
                </button>
              )
            })}
          </div>

          {answered && (
            <div ref={answerText} role="status" className="scroll-mb-4 mt-6 flex flex-col items-center text-center animate-rise short:mt-3">
              <div className={cn('text-[15px] font-semibold', right ? 'text-good' : 'text-again')}>
                {right ? t.right : t.itWas(round.price.display)}
              </div>
              <div lang={targetLang} className="mt-1.5 text-[26px] font-bold leading-tight tracking-tight text-accent short:mt-1 short:text-[23px]">{round.price.r}</div>
              {/* Not when it only says what the line on top does: "phone number". */}
              {!round.price.ctx.includes(round.price.km) && (
                <div lang="km" className="text-[18px] text-muted">
                  {round.price.km}
                </div>
              )}
              {full && <p className="mt-2 text-[15px] leading-snug text-muted text-balance">{numbers.shortFor(full)}</p>}
            </div>
          )}
        </div>
      </main>

      {/* Without a button in it, it gives its room to the answers on a phone turned sideways. */}
      <footer className={cn('shrink-0 border-t border-line bg-bg pb-safe', !answered && 'low:hidden')}>
        <div className="mx-auto flex h-[88px] max-w-md items-center px-5 short:h-[76px]">
          {answered ? (
            <Button size="lg" block {...tap(next)} className="animate-fade">
              {last ? t.seeScore : t.next}
            </Button>
          ) : (
            <p className="w-full text-center text-[14px] text-muted">{numbers.tap[kind]}</p>
          )}
        </div>
      </footer>
      <FlagSheet noteId={flagging ? round.price.id : null} onClose={closeFlag} />
    </div>
  )
}

function DrillEnd({ kind, kinds, missed, total, onAgain, onDone }: { kind: DrillSet; kinds: DrillSet[]; missed: DrillPrice[]; total: number; onAgain: () => void; onDone: () => void }) {
  const { drill: t, numbers } = useT('enapp')
  // "See your score" was tapped right here: its second tap mustn't leave the score unread.
  const tap = useTapGuard('end')
  const score = total - missed.length
  const share = score / total
  const [emoji, cheer] =
    share === 1 ? ['🏆', numbers.all[kind]] : share >= 0.8 ? ['🎉', t.sharpEars] : share >= 0.5 ? ['👍', numbers.half[kind]] : ['💪', numbers.few]
  return (
    <div className="fixed inset-0 overflow-y-auto bg-bg">
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col px-6 pt-safe pb-safe">
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center animate-rise short:py-4">
          {/* What he missed needs its room. */}
          {!missed.length && (
            <div className="mb-4 text-[56px] leading-none" aria-hidden>
              {emoji}
            </div>
          )}
          <h1 ref={useFocusFirst()} tabIndex={-1} className="text-[17px] font-semibold text-muted outline-none">
            {numbers.name[kind]}
          </h1>
          <p className="mt-1 text-[56px] font-bold leading-none tracking-tight tabular-nums" aria-label={t.score(score, total)}>
            {score}
            <span className="text-faint">/{total}</span>
          </p>
          <p className="mt-3 max-w-xs text-[16px] text-balance text-muted">{cheer}</p>
          <NumberSwitches kind={kind} kinds={kinds} className="mt-6 short:mt-3" />
          {/* A phone number has no Khmer of its own: its digits. */}
          <OnceMore
            phrases={missed.slice(0, 4).map((p) => ({ km: p.kind === 'phone' ? p.display : p.km, r: p.r, en: p.display, audio: p.audio }))}
            // The choice of drills stands above it, in Say English two rows of it.
            tight="[@media_(max-height:656px)]:hidden khmer:[@media_(max-height:719px)]:hidden"
            className="mt-6 short:mt-3"
          />
          <p className="mt-6 text-[13px] text-muted text-balance short:mt-3">{useT('play').round.justForFun}</p>
        </div>
        <div className="flex flex-col gap-2 pb-6">
          <Button size="lg" block {...tap(onAgain)}>
            {t.again}
          </Button>
          <Button variant="ghost" block {...tap(onDone)}>
            {useT('common').done}
          </Button>
        </div>
      </div>
    </div>
  )
}
