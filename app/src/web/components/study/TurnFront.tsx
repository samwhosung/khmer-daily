// The your-turn card (decisions/0009): a dialogue that stops at each of his lines. He says it out
// loud, then hears it and compares, and goes on when he's ready. One rating at the end (the transcript
// is the back). The card drives the footer button and Space through `onAction`.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Lightbulb } from 'lucide-react'
import type { Dialogue } from '@shared/content'
import { playSequence, stopAudio, useAudioTrouble, useSequence, wontLoad } from '../../lib/audio'
import { cn } from '../../lib/cn'
import { useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import type { TurnStep } from '../../lib/studySession'
import { Bubble, BubbleLabel } from '../Bubble'
import { Roman } from '../RomanText'
import { RoundPlay, SequencePlayButton, SequenceSlowButton } from '../ui/PlayButton'
import { FrontButton } from './FrontButton'
import { Hint } from './Hint'
import { FirstTime, Moment } from './PracticeFaces'
import { stop } from './SideHeading'
import { SoundTrouble } from './SoundTrouble'
import { taskOf } from './TaskHead'

/**
 * "Go on" turns into "Skip to my turn" by itself when their reply starts, and a tap already on its
 * way to "Go on" mustn't cut the reply off. That's reaction time, so it's longer than the bottom
 * bar's guard against double taps (SETTLE_MS).
 */
const REPLY_STARTED_MS = 800

/** What the footer's big button (and Space, Enter) does right now; null = the card is done. */
export interface FrontAction {
  label: string
  run: () => void
}

const turnKey = (note: Dialogue, at: number, slow = false) => `${note.id}:turn:${at}${slow ? ':slow' : ''}`

export function TurnFront({
  note,
  autoplay,
  from,
  onStep,
  onAction,
  onHint,
  onDone,
}: {
  note: Dialogue
  autoplay: boolean
  /** Where he left this conversation, if he comes back to it. */
  from: TurnStep | null
  onStep: (step: TurnStep) => void
  onAction: (a: FrontAction | null) => void
  /** He looked at a hint: the honest answer is Not yet. */
  onHint: () => void
  /** The conversation is over: show the back. */
  onDone: () => void
}) {
  const { dialogue: t, faces } = useT('study')
  const { tasks } = useT('cards')
  const { face, targetLang } = useFace()
  const lines = note.lines
  const nextYou = useCallback((i: number) => {
    let j = i
    while (j < lines.length && !lines[j].you) j++
    return j
  }, [lines])
  const first = nextYou(0)
  const [step, setStep] = useState<TurnStep>(() =>
    from ? (from.mode === 'playing' ? { mode: 'idle', at: from.at } : from) : first === 0 ? { mode: 'yours', at: 0 } : { mode: 'idle', at: 0 },
  )
  /** His lines whose hint he opened, and their lines whose sound wouldn't load. */
  const [hinted, setHinted] = useState<Set<number>>(() => new Set())
  const [unheard, setUnheard] = useState<Set<number>>(() => new Set())
  /** The first tap folds the explanation away: from then on the room is for the conversation. */
  const [touched, setTouched] = useState(from !== null && (from.mode === 'done' || from.at > 0))
  // Each start of playback gets a token; a promise from an older one does nothing.
  const token = useRef(0)

  /**
   * Play their lines from `i` up to his next turn. `tapped`: he asked for it, so if the browser
   * won't play them the conversation moves on anyway rather than leaving the card stuck. Stopped
   * autoplay just waits for a tap. Lines that won't load are shown instead (below).
   */
  const runFrom = useCallback(
    (i: number, tapped = false) => {
      const my = ++token.current
      if (i >= lines.length) return setStep({ mode: 'done' })
      const j = nextYou(i)
      if (j === i) return setStep({ mode: 'yours', at: i })
      setStep({ mode: 'playing', at: i, to: j })
      const files = lines.slice(i, j).map((l) => l.audio)
      void playSequence(files, turnKey(note, i)).then((ok) => {
        if (token.current !== my || (!ok && wontLoad(files))) return
        if (!ok && !tapped) return setStep({ mode: 'idle', at: i })
        setStep(j >= lines.length ? { mode: 'done' } : { mode: 'yours', at: j })
      })
    },
    [lines, nextYou, note],
  )

  const showMine = useCallback(
    (at: number) => {
      token.current++
      setStep({ mode: 'model', at })
      // It stays until he taps "Go on": this is the moment to compare. With automatic sound off it has its play button.
      if (autoplay) void playSequence([lines[at].audio], turnKey(note, at))
      else stopAudio()
    },
    [autoplay, lines, note],
  )

  // Start: their opening lines play by themselves when autoplay is on (or the ones he left at).
  useEffect(() => {
    if (autoplay && step.mode === 'idle') runFrom(step.at)
    else stopAudio() // whatever the last card was playing
    return () => {
      token.current++
    }
    // Once per card (the card remounts for each new card).
  }, [])

  useEffect(() => () => stopAudio(), [])

  /** Their lines are over (skipped, or they won't load): on to his turn at `to`, or the end. */
  const endRun = (to: number) => {
    token.current++
    stopAudio()
    setStep(to >= lines.length ? { mode: 'done' } : { mode: 'yours', at: to })
  }

  // Their lines won't load: he reads them instead, and goes on.
  const noSound = useAudioTrouble(step.mode === 'playing' ? lines.slice(step.at, step.to).map((l) => l.audio) : [])
  useEffect(() => {
    if (!noSound || step.mode !== 'playing') return
    const { at, to } = step
    setUnheard((s) => new Set([...s, ...Array.from({ length: to - at }, (_, k) => at + k)]))
    endRun(to)
  }, [noSound])

  // Whatever the length of the conversation so far, what he has to do now is on screen. Before it begins, that's how it goes, on top.
  const now = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (touched || step.mode !== 'idle' || step.at > 0) now.current?.scrollIntoView({ block: 'nearest' }) // no return: newer browsers give a promise back
  }, [step, touched])

  /** When the step last changed by itself: a tap meant for the button before it does nothing. */
  const changedAt = useRef(0)

  // The footer button follows the step.
  useEffect(() => {
    changedAt.current = Date.now()
    onStep(step)
    const offer = (label: string, run: () => void) =>
      onAction({
        label,
        run: () => {
          setTouched(true)
          run()
        },
      })
    if (step.mode === 'idle') offer(step.at === 0 ? t.start : t.goOn, () => runFrom(step.at, true))
    else if (step.mode === 'playing')
      offer(step.to >= lines.length ? t.skipToEnd : t.skip, () => {
        // "Go on" turns into this as their reply starts: a tap aimed at "Go on" mustn't cut it off.
        if (Date.now() - changedAt.current < REPLY_STARTED_MS) return
        endRun(step.to)
      })
    else if (step.mode === 'yours') offer(t.showMyLine, () => showMine(step.at))
    else if (step.mode === 'model')
      offer(t.goOn, () => {
        stopAudio()
        runFrom(step.at + 1, true)
      })
    else {
      onAction(null)
      onDone()
    }
  }, [step])

  /** The lines before his current turn (to hear them again), at either speed. */
  const before = (at: number) => {
    let i = at
    while (i > 0 && !lines[i - 1].you) i--
    return { from: i, files: lines.slice(i, at) }
  }
  const at = step.mode === 'done' ? lines.length : step.at
  const playingRun = useSequence(step.mode === 'playing' ? lines.slice(step.at, step.to).map((l) => l.audio) : [], step.mode === 'playing' ? turnKey(note, step.at) : '-')
  /** Their line that's being said right now. */
  const speaking = step.mode === 'playing' ? step.at + (playingRun.index ?? 0) : -1

  const yourAt = step.mode === 'yours' ? step.at : -1
  const yours = yourAt >= 0 ? lines[yourAt] : null
  /** What he answers: the last thing they said before his turn. */
  const prev = yours || step.mode === 'model' ? before(at) : null
  /** Their lines up to here he has answered: nothing is given away any more, so they show their words. */
  const readable = step.mode === 'model' ? at : before(at).from
  const asks = tasks[taskOf(note, 'turn', step)]
  /** The talk so far, up to the line that is said, or the one of his that is shown. */
  const said = step.mode === 'playing' ? speaking + 1 : step.mode === 'model' ? at + 1 : at

  const [firstWord, ...rest] = yours?.r.split(' ') ?? []
  // One word would be the whole answer.
  const hint = rest.length === 0 ? null : hinted.has(yourAt) ? (
    <Hint>
      <Roman r={`${firstWord} …`} lang={targetLang} size="text-[20px]" />
    </Hint>
  ) : (
    <FrontButton
      onClick={() => {
        setHinted((h) => new Set(h).add(yourAt))
        onHint()
      }}
      icon={<Lightbulb size={15} />}
    >
      {faces.firstWord}
    </FrontButton>
  )
  return (
    <div className="flex w-full max-w-md flex-col">
      {!touched && <FirstTime kind="turn" className="mb-5" />}

      {/* The talk so far. Theirs are only to hear until he has answered them, unless they couldn't be heard. */}
      <ol className="flex w-full flex-col gap-2">
        {lines.slice(0, said).map((l, i) => {
          if (l.you) {
            // His line just now, to compare with what he said; the ones before are small.
            const now = step.mode === 'model' && i === at
            return (
              <li key={i} className="flex flex-col">
                <Bubble by="you" faint={!now} className={now ? 'px-4 py-3 animate-fade' : 'px-3.5 py-1 text-muted'}>
                  <span className="sr-only">{t.you}</span>
                  {now ? (
                    <>
                      <Roman r={l.r} lang={targetLang} size="text-[24px]" />
                      <div className="mt-1 flex items-center gap-3">
                        <SequencePlayButton files={[l.audio]} seqKey={turnKey(note, i)} size="sm" />
                        <div className="min-w-0 text-[15px] khmer:text-[17px]">{face(l).meaning}</div>
                      </div>
                    </>
                  ) : (
                    <span lang={targetLang} className="text-[15px]">
                      {l.r}
                    </span>
                  )}
                </Bubble>
              </li>
            )
          }
          // The last thing they said before his line, however many lines: here he can hear it again.
          const last = prev !== null && i === at - 1
          const words = unheard.has(i) || i < readable
          return (
            <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <Bubble by="them" faint={!last && i !== speaking} className={cn('flex items-center gap-2.5', last ? 'py-1.5 pl-1.5 pr-4' : 'px-3.5 py-1')}>
                {last && (
                  <SequencePlayButton files={prev.files.map((x) => x.audio)} seqKey={turnKey(note, prev.from)} size="sm" label={t.replay} />
                )}
                <span className="sr-only">{l.who}</span>
                {words && !(prev && i >= prev.from) ? (
                  <span lang={targetLang} className="text-[15px] text-muted">
                    {l.r}
                  </span>
                ) : words ? (
                  <div className="min-w-0 py-1">
                    <Roman r={l.r} lang={targetLang} size="text-[19px]" />
                    <div className="text-[15px] text-muted khmer:text-[17px] khmer:text-fg">{face(l).meaning}</div>
                  </div>
                ) : (
                  <span aria-hidden className={cn('text-[17px] leading-6 tracking-[2px]', i === speaking ? 'animate-pulse' : !last && 'text-muted')}>
                    •••
                  </span>
                )}
              </Bubble>
              {last && <SequenceSlowButton files={prev.files.map((x) => x.audioSlow)} seqKey={turnKey(note, prev.from, true)} />}
            </li>
          )
        })}
      </ol>
      {prev && <SoundTrouble files={[...prev.files.flatMap((l) => [l.audio, l.audioSlow]), ...(step.mode === 'model' ? [lines[at].audio] : [])]} />}

      {/* Announces the step for screen readers, in the words of the head (TaskHead), and on his turn what he wants to say. */}
      <span role="status" className="sr-only">
        {step.mode === 'playing' || yours ? `${asks.verb}. ${stop(asks.line)}` : ''}
        {yours && ` ${yours.cue ?? face(yours).meaning}`}
      </span>
      <div ref={now} className="scroll-my-3">
        {step.mode === 'idle' && (
          <div className="flex justify-center py-4">
            <RoundPlay
              playing={false}
              size="xl"
              variant="ink"
              label={step.at === 0 ? t.start : t.goOn}
              onPlay={() => {
                setTouched(true)
                runFrom(step.at, true)
              }}
            />
          </div>
        )}
        {/* What he wants to get across, free; how it begins is the hint. When the words are his own it's told like a scene. When
            they're given they stand in his bubble, in quotation marks like on a say card: in the middle of the card they read
            like the translation of what they just said. */}
        {yours &&
          (yours.cue ? (
            <Moment text={yours.cue} hint={hint} className="mt-6 animate-fade low:mt-3" />
          ) : (
            <div className="mt-4 flex flex-col animate-fade low:mt-2">
              <Bubble by="also" className="px-4 py-3 low:py-2">
                <BubbleLabel>{t.you}</BubbleLabel>
                <div className="text-[24px] font-semibold leading-tight tracking-tight text-balance low:text-[20px]">“{face(yours).meaning}”</div>
              </Bubble>
              <div className="mt-2 flex min-h-12 items-center self-end low:mt-0">{hint}</div>
            </div>
          ))}
      </div>
    </div>
  )
}
