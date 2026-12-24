import { useCallback, useEffect, useMemo, useState } from 'react'
import { cueFor } from '@shared/content'
import { Countdown } from '../../components/play/Countdown'
import { PlayGate } from '../../components/play/PlayGate'
import { Round, useTwoAnswers } from '../../components/play/Round'
import { RoundEnd } from '../../components/play/RoundEnd'
import { useRoundSound } from '../../components/play/useRoundSound'
import { useEndActions, useProgress, useRounds } from '../../components/play/useRounds'
import { endPhrase } from '../../components/study/endPicks'
import { AnswerThem, CouldSay, TheySaid } from '../../components/study/PracticeFaces'
import { SaidBack, SaidFront, SideHeading } from '../../components/study/SideHeading'
import { SoundTrouble } from '../../components/study/SoundTrouble'
import { RoundPlay } from '../../components/ui/PlayButton'
import { useLeave } from '../../components/ui/useLeave'
import { playAudio, playSequence, stopAudio, useSequence } from '../../lib/audio'
import { useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { dealComebacks, type Line } from '../../lib/play/comebacks'
import type { PlayData } from '../../lib/play/data'
import { useSettings } from '../../lib/settings'

/** Comebacks: someone says a line to him, he answers fast. Ten lines, nothing scheduled. */
export default function Comebacks() {
  return <PlayGate game="comebacks">{(d) => <Play {...d} />}</PlayGate>
}

function Play({ deck, met }: PlayData) {
  const { items, n, again } = useRounds('comebacks', (used, rng) => dealComebacks(deck, met, used, rng))
  return <Lines key={n} lines={items} onAgain={again} />
}

/** Waiting to hear the line; the seconds he has to answer; what he could have said. */
type Phase = 'listen' | 'answer' | 'shown'

const voiceKey = (line: Line) => `comeback:${line.id}`

function Lines({ lines, onAgain }: { lines: Line[]; onAgain: () => void }) {
  const t = useT('play')
  const [{ autoplay, showKhmerScript }] = useSettings()
  const { at, item: line, right, missed, answer } = useProgress('comebacks', lines, (l) => l.id)
  const [phase, setPhase] = useState<Phase>('listen')
  useRoundSound(useMemo(() => [...lines.flatMap((l) => [l.audio, l.reply.audio]), ...lines.flatMap((l) => l.reply.audioSlow ?? [])], [lines]))
  const leave = useLeave('/')
  const end = useEndActions(onAgain)

  /** The time to answer starts when the voice has finished, so not at all if it was blocked, won't load or was stopped. Leaving the app stops it too. */
  const say = useCallback((l: Line) => {
    setPhase('listen')
    void playSequence([l.audio], voiceKey(l)).then((heard) => heard && setPhase('answer'))
  }, [])
  useEffect(() => {
    if (line && autoplay) say(line)
    else stopAudio()
  }, [line, autoplay, say])

  const twoAnswers = useTwoAnswers((had) => {
    setPhase('listen')
    answer(had)
  }, t.comebacks.mineWorked)

  if (!line)
    // Three lines each, with what they said: four fit a small phone.
    return <RoundEnd title={t.round.score(right, lines.length)} missed={missed.flatMap((l) => endPhrase(l, 'reply') ?? [])} max={4} actions={end} />

  const show = () => {
    setPhase('shown')
    if (autoplay) void playAudio(line.reply.audio)
    else stopAudio()
  }
  const shown = phase === 'shown'
  return (
    <Round
      name={t.strip.comebacks}
      step={at}
      done={at}
      of={lines.length}
      onClose={leave}
      big={{ label: t.comebacks.saidIt, run: show }}
      answers={shown ? twoAnswers : null}
      task="reply"
      answered={shown}
    >
      {shown ? <Answer line={line} showKhmer={showKhmerScript} /> : <Front line={line} first={at === 0} counting={phase === 'answer'} onPlay={() => say(line)} onTimeUp={show} onAway={() => setPhase('listen')} />}
    </Round>
  )
}

/** Only who says it and the voice: he answers from the ear, so no words and no drawing. */
function Front({
  line,
  first,
  counting,
  onPlay,
  onTimeUp,
  onAway,
}: {
  line: Line
  first: boolean
  counting: boolean
  onPlay: () => void
  onTimeUp: () => void
  onAway: () => void
}) {
  const f = useT('study').faces
  const t = useT('play').comebacks
  const { playing } = useSequence([line.audio], voiceKey(line))
  const cue = cueFor(line, 'reply', () => undefined)
  return (
    <div data-item={line.id} className="flex w-full flex-col items-center text-center">
      <SideHeading>
        <SaidFront note={line} kind="reply" />
      </SideHeading>
      {/* The time runs in his bubble. */}
      <AnswerThem
        line={cue?.line}
        sound={<RoundPlay playing={playing} onPlay={onPlay} size="lg" variant="ink" label={f.playAgain} />}
        trouble={<SoundTrouble files={[line.audio]} onRetry={onPlay} />}
        yours={counting && <Countdown onEnd={onTimeUp} onAway={onAway} />}
      />
      {/* What the head doesn't say: how fast. */}
      {first && <p className="mt-6 text-[15px] text-muted low:mt-2">{t.fiveSeconds}</p>}
    </div>
  )
}

/** The talk goes on, as on a reply card: what they said, then a good comeback in the learner's own voice. */
function Answer({ line, showKhmer }: { line: Line; showKhmer: boolean }) {
  const { face } = useFace()
  const { reply } = line
  const { meaning, script } = face(reply)
  return (
    <div data-item={line.id} className="flex w-full flex-col gap-2.5 animate-rise">
      <SideHeading>
        <SaidBack note={line} kind="reply" />
      </SideHeading>
      <TheySaid note={line} />
      <CouldSay r={reply.r} meaning={meaning} script={showKhmer && script} audio={reply.audio} audioSlow={reply.audioSlow} drawing={reply.noteId} />
      <SoundTrouble files={[reply.audio, reply.audioSlow ?? '']} />
    </div>
  )
}
