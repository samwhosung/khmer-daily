import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { Check, Volume2, X } from 'lucide-react'
import type { Deck } from '@shared/content'
import { SOUNDS_ON } from '../lib/app'
import { playAudio, prefetch, stopAudio } from '../lib/audio'
import { cn } from '../lib/cn'
import { useDeck } from '../lib/content'
import { useFace } from '../lib/course'
import { useT } from '../lib/i18n'
import { useSettings } from '../lib/settings'
import { ALL_SOUNDS, findSound, makeSoundRounds, roundsAudio, saveBest, scoreBySound, wordAudio, type SoundRound } from '../lib/sounds'
import { NoSounds } from '../components/sounds/NoSounds'
import { SideHeading } from '../components/study/SideHeading'
import { TaskHead } from '../components/study/TaskHead'
import { useTapGuard } from '../components/ui/ActionBar'
import { Button } from '../components/ui/Button'
import { IconButton } from '../components/ui/IconButton'
import { isTyping } from '../components/ui/keys'
import { PlayButton } from '../components/ui/PlayButton'
import { useFocusFirst } from '../components/ui/useFocusFirst'
import { useScrollTo } from '../components/ui/useScrollTo'
import { useScrollToTop } from '../components/ui/useScrollToTop'
import { SoundTrouble } from '../components/study/SoundTrouble'

/**
 * The ear drill: hear one word of a minimal pair, pick which it was.
 * /drill/sounds mixes every sound; /drill/sounds/:id drills one. Nothing goes in the event log;
 * the best score per sound is kept on this device. The session's audio is fetched up front.
 */
export default function SoundDrill() {
  return SOUNDS_ON ? <SoundDrillRoute /> : <Navigate to="/" replace />
}

function SoundDrillRoute() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { deck } = useDeck()
  const [game, setGame] = useState(0)
  useScrollToTop(game)
  useEffect(() => stopAudio, [])
  const back = id ? `/sounds/${id}` : '/sounds'
  // Leaving goes back to the screen that opened the drill (the list or a guide) rather than
  // stacking a new copy of it on top, so that screen's own back arrow still leads out.
  const exit = useCallback(() => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate(back, { replace: true })), [navigate, back])

  if (!deck?.sounds?.some((s) => s.pairs.length)) return <NoSounds />
  if (id && !findSound(deck, id)?.pairs.length) return <Navigate to="/sounds" replace />
  return <DrillSession key={`${id ?? ''}:${game}`} deck={deck} soundId={id ?? null} onAgain={() => setGame((g) => g + 1)} onDone={exit} />
}

function DrillSession({ deck, soundId, onAgain, onDone }: { deck: Deck; soundId: string | null; onAgain: () => void; onDone: () => void }) {
  const { drill: t, sounds } = useT('enapp')
  const ear = sounds.drill
  const { targetLang } = useFace()
  const [settings] = useSettings()
  const rounds = useMemo(() => makeSoundRounds(deck, soundId), [deck, soundId])
  const [at, setAt] = useState(0)
  const [answers, setAnswers] = useState<(number | null)[]>([])
  const round: SoundRound | undefined = rounds[at]
  const picked = answers[at] ?? null
  const last = at === rounds.length - 1
  // On a phone turned sideways the answers and Next take each other's place: a double tap presses one of them.
  const tap = useTapGuard(`${at} ${picked !== null}`)
  const answerText = useScrollTo(picked !== null)
  const name = soundId ? findSound(deck, soundId)!.title : ear.all

  useEffect(() => prefetch(roundsAudio(rounds)), [rounds])
  // Each round says its word by itself (unless autoplay is off); the big button always replays it.
  const autoplay = settings.autoplay
  useEffect(() => {
    if (round && autoplay) void playAudio(round.audio)
  }, [round, autoplay])

  const pick = useCallback(
    (i: number) => {
      if (!round) return
      if (picked !== null) return void playAudio(wordAudio(round.options[i], round.voice)) // after answering: compare
      setAnswers((a) => {
        const next = [...a]
        next[at] = i
        return next
      })
    },
    [round, picked, at],
  )
  const next = useCallback(() => {
    if (picked === null) return
    stopAudio()
    setAt((a) => a + 1)
  }, [picked])
  const replay = useCallback(() => {
    if (round) void playAudio(round.audio)
  }, [round])

  // A tapped button keeps focus but mustn't swallow Space/Enter; one reached with Tab may.
  const tapped = useRef<Element | null>(null)
  useEffect(() => {
    const onPointer = (e: PointerEvent) => (tapped.current = e.target instanceof Element ? e.target.closest('button, a') : null)
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || !round) return
      if (e.key === 'Tab') tapped.current = null
      const k = e.key.toLowerCase()
      if (k === ' ' || k === 'enter') {
        const el = e.target instanceof HTMLElement ? e.target.closest('button, a') : null
        if (el && el !== tapped.current) return // the focused control handles it
        e.preventDefault()
        if (e.repeat) return
        if (k === ' ') replay()
        else next()
      } else if (k === '1' || k === '2') pick(Number(k) - 1)
    }
    window.addEventListener('pointerdown', onPointer, true)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onPointer, true)
      window.removeEventListener('keydown', onKey)
    }
  }, [round, next, pick, replay])

  if (!round) return <DrillEnd soundId={soundId} name={name} rounds={rounds} answers={answers} onAgain={onAgain} onDone={onDone} />

  const answered = picked !== null
  const right = picked === round.answer
  const target = round.options[round.answer]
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
          <div className="min-w-0 flex-1 pr-11 text-center text-[13px] text-muted tabular-nums">
            <span className="font-semibold text-fg">{ear.name}</span> <span className="whitespace-nowrap">· {at + 1} / {rounds.length}</span>
          </div>
        </div>
      </header>
      </TaskHead>

      <main className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div
          key={at}
          data-pair={round.pair.id}
          data-target={round.target}
          data-voice={round.voice}
          className="mx-auto flex min-h-full max-w-md flex-col items-center px-5 pb-6 pt-2 animate-fade"
        >
          <SideHeading>{ear.question}</SideHeading>
          <p className="text-center text-[13px] text-muted">{soundId ? name : round.sound.title}</p>
          <div className="mt-6 short:mt-3">
            <PlayButton src={round.audio} size="xl" variant="ink" label={ear.playAgain} className="short:size-20 tiny:size-16" />
          </div>
          <SoundTrouble files={[round.audio]} className="-mb-4 mt-2" />

          <p className="mt-6 text-[15px] text-muted short:mt-3">{answered ? ear.compare : ear.question}</p>
          <div role="group" aria-label={t.answers} className="mt-3 grid w-full grid-cols-2 gap-3">
            {round.options.map((o, i) => {
              const correct = i === round.answer
              return (
                <button
                  key={o.km}
                  type="button"
                  {...tap(() => pick(i))}
                  aria-label={answered ? ear.hearIt(`${o.r}, ${o.g}${correct ? ` ${t.rightAnswer}` : i === picked ? ` ${t.yourAnswer}` : ''}`) : `${o.r}, ${o.g}`}
                  className={cn(
                    'relative flex min-h-20 tiny:min-h-16 flex-col items-center justify-center rounded-2xl px-3 py-3 text-center transition-[background-color,box-shadow] duration-200 select-none active:scale-[0.98]',
                    !answered && 'bg-surface ring-1 ring-line hover:bg-surface-2',
                    answered && correct && 'bg-good-soft ring-2 ring-good',
                    answered && !correct && i === picked && 'bg-again-soft ring-2 ring-again',
                    answered && !correct && i !== picked && 'bg-surface ring-1 ring-line hover:bg-surface-2',
                  )}
                >
                  <span lang={targetLang} className="text-[22px] font-bold leading-tight text-accent">{o.r}</span>
                  <span className="mt-0.5 text-[14px] leading-snug text-muted khmer:text-[16px] khmer:text-fg">{o.g}</span>
                  {answered && <Volume2 aria-hidden size={14} className="mt-1 text-faint" />}
                  {answered && (correct || i === picked) && (
                    <span
                      aria-hidden
                      className={cn('absolute -right-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full text-bg ring-2 ring-bg', correct ? 'bg-good' : 'bg-again')}
                    >
                      {correct ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {answered && (
            <div ref={answerText} role="status" className="scroll-mb-4 mt-6 flex flex-col items-center text-center animate-rise short:mt-3">
              <div className={cn('text-[15px] font-semibold', right ? 'text-good' : 'text-again')}>
                {right ? t.right : t.itWas(`${target.r} (${target.g})`)}
              </div>
              {round.pair.note && <p className="mt-1.5 max-w-xs text-[14px] leading-snug text-muted">{round.pair.note}</p>}
              {/* No link to the guide mid-drill: it would end the session. The score screen links each sound. */}
              <p className="mt-3 max-w-xs text-[14px] leading-snug text-muted">{round.sound.short}{!targetLang && '.'}</p>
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
            <p className="w-full text-center text-[14px] text-muted">{ear.tap}</p>
          )}
        </div>
      </footer>
    </div>
  )
}

function DrillEnd({
  soundId,
  name,
  rounds,
  answers,
  onAgain,
  onDone,
}: {
  soundId: string | null
  name: string
  rounds: SoundRound[]
  answers: (number | null)[]
  onAgain: () => void
  onDone: () => void
}) {
  const { drill: t, sounds } = useT('enapp')
  const ear = sounds.drill
  const bySound = useMemo(() => scoreBySound(rounds, answers), [rounds, answers])
  const score = bySound.reduce((n, s) => n + s.right, 0)
  const total = rounds.length
  useEffect(() => {
    saveBest(soundId ?? ALL_SOUNDS, score, total)
  }, [soundId, score, total])
  // "See your score" was tapped right here: its second tap mustn't leave the score unread.
  const tap = useTapGuard('end')
  const share = total ? score / total : 0
  const [emoji, cheer] =
    share === 1
      ? ['🏆', ear.every]
      : share >= 0.8
        ? ['🎉', t.sharpEars]
        : share >= 0.5
          ? ['👍', ear.half]
          : ['💪', ear.few]
  return (
    <div className="fixed inset-0 overflow-y-auto bg-bg">
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col px-6 pt-safe pb-safe">
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center animate-rise">
          <div className="text-[56px] leading-none" aria-hidden>
            {emoji}
          </div>
          <h1 ref={useFocusFirst()} tabIndex={-1} className="mt-4 text-[17px] font-semibold text-muted outline-none">
            {ear.name} · {name}
          </h1>
          <p className="mt-1 text-[56px] font-bold leading-none tracking-tight tabular-nums" aria-label={t.score(score, total)}>
            {score}
            <span className="text-faint">/{total}</span>
          </p>
          <p className="mt-3 max-w-xs text-[16px] text-balance text-muted">{cheer}</p>
          {bySound.length > 1 && (
            <ul aria-label={ear.bySound} className="mt-6 w-full divide-y divide-line rounded-card border border-line text-left">
              {bySound.map((s) => (
                <li key={s.sound.id}>
                  <Link replace to={`/sounds/${s.sound.id}`} className="flex items-center gap-3 px-4 py-2.5 text-[14px] hover:bg-surface-2">
                    <span className="min-w-0 flex-1 leading-snug">{s.sound.title}</span>
                    <span className={cn('font-semibold tabular-nums', s.right === s.total ? 'text-good' : 'text-muted')}>
                      {s.right}/{s.total}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {bySound.length === 1 && score < total && (
            <Link replace to={`/sounds/${bySound[0].sound.id}`} className="mt-5 text-[15px] font-medium text-accent underline-offset-2 hover:underline">
              {ear.read}
            </Link>
          )}
          <p className="mt-6 text-[13px] text-muted text-balance">{useT('play').round.justForFun}</p>
        </div>
        <div className="flex flex-col gap-2 pb-6">
          <Button size="lg" block {...tap(onAgain)}>
            {t.again}
          </Button>
          <Button variant="ghost" block {...tap(onDone)}>
            {useT('common').back}
          </Button>
        </div>
      </div>
    </div>
  )
}
