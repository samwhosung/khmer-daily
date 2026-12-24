// Practice cards (decisions/0009): the cue is the real situation, not the English sentence.
//   reply: someone says the note to him; he answers.  scene: a moment in words; he says what fits.
// The your-turn dialogue is TurnFront.tsx.
import { useState, type ReactNode } from 'react'
import { Lightbulb } from 'lucide-react'
import { noteAudio, type Note, type PracticeKind, type WordChip } from '@shared/content'
import { useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { cn } from '../../lib/cn'
import { BOX, BoxText } from '../BoxRow'
import { Bubble, BubbleLabel } from '../Bubble'
import { NoteBack } from '../NoteBack'
import { PhraseTop } from '../PhraseTop'
import { KhmerBit, LINE_44, Roman, RomanText, WholeWords } from '../RomanText'
import { PlayButton, SlowButton } from '../ui/PlayButton'
import { WordChips } from '../WordChips'
import { useBuildUp } from './BuildUp'
import { CueLine } from './CardCue'
import { FrontButton } from './FrontButton'
import { Hint } from './Hint'
import { AlsoAnswers, AlsoWorks } from './OtherWays'
import { SoundTrouble } from './SoundTrouble'

/**
 * The voice a reply card's front plays. A phrase the learner also says has a second recording (their
 * own voice), so every other review he hears it from someone else: real speech varies, and the same
 * clip every time gets recognized as a sound rather than understood.
 */
export function replyVoice(note: Note, reps: number): { audio: string; slow: string } {
  return reps % 2 === 1 && note.sayAudio ? noteAudio(note, 'say') : noteAudio(note, 'reply')
}

/**
 * Where his answer goes, on the front of a reply card and in Comebacks: what they said is their bubble on the left, only to
 * hear, and under it his own is still empty (decisions/0024). `yours`: what is in his instead of the three dots.
 */
export function AnswerThem({ line, sound, words, trouble, yours }: { line?: string; sound: ReactNode; words?: ReactNode; trouble?: ReactNode; yours?: ReactNode }) {
  return (
    // Turned sideways they stand beside each other: both have to be in sight.
    <div className="flex w-full max-w-md flex-col gap-4 low:gap-2 low:landscape:max-w-xl low:landscape:flex-row low:landscape:justify-between">
      <div className="flex min-w-0 flex-col">
        {line && <CueLine left className="mb-2 low:mb-1 low:text-[15px]">{line}</CueLine>}
        <Bubble by="them" className="p-2.5 pr-4 low:p-1.5 low:pr-3 low:landscape:flex low:landscape:items-center low:landscape:gap-2">
          <div className="flex items-center gap-3">{sound}</div>
          {words}
        </Bubble>
        {trouble}
      </div>
      <YourLine>{yours}</YourLine>
    </div>
  )
}

/**
 * His line, not said yet: on every card where the words are his own, so that what's missing is seen to be an answer and not a
 * translation. The answer side fills it (CouldSay). `children`: what is in it instead of the three dots.
 */
function YourLine({ className = 'w-48 low:w-40', children }: { className?: string; children?: ReactNode }) {
  const { you } = useT('study').dialogue
  return (
    <Bubble by="also" className={cn('flex min-h-19 shrink-0 flex-col px-4 pb-3 pt-2 low:min-h-11 low:flex-row low:items-center low:gap-3 low:py-1', className)}>
      <div aria-hidden>
        <BubbleLabel>{you}</BubbleLabel>
      </div>
      <div className="flex flex-1 items-center justify-center">
        {children || (
          <span aria-hidden className="text-[28px] leading-none tracking-[4px] text-accent">
            •••
          </span>
        )}
      </div>
    </Bubble>
  )
}

/** Reply front: the note plays, said to him. No English; what they said is a hint. */
export function ReplyFront({ note, line, reps, onHint }: { note: Note; line?: string; reps: number; onHint: () => void }) {
  const voice = replyVoice(note, reps)
  const { face, targetLang } = useFace()
  const t = useT('study').faces
  const [hint, setHint] = useState(false)
  return (
    <AnswerThem
      line={line}
      sound={
        <>
          <PlayButton src={voice.audio} size="lg" variant="ink" label={t.playAgain} />
          <SlowButton src={voice.slow} />
        </>
      }
      words={
        // Reserved height, so that words of one line each move nothing.
        <div className="mt-1.5 flex min-h-13 flex-col justify-center low:mt-0.5 low:min-h-9">
          {hint ? (
            <Hint className="px-1">
              <Roman r={note.r} lang={targetLang} size="text-[20px]" />
              <div className="text-[15px] leading-snug text-muted khmer:text-[17px] khmer:text-fg">{face(note).meaning}</div>
            </Hint>
          ) : (
            <FrontButton
              onClick={() => {
                setHint(true)
                onHint()
              }}
              icon={<Lightbulb size={15} />}
            >
              {t.showTheirs}
            </FrontButton>
          )}
        </div>
      }
      trouble={<SoundTrouble files={[voice.audio, voice.slow]} />}
    />
  )
}

/** What happens, told as running text from the left (a headline in the middle would be a sentence to translate), then his empty bubble, with some help beside it. */
export function Moment({ text, hint, className }: { text: string; hint: ReactNode; className?: string }) {
  return (
    <div className={cn('flex w-full flex-col', className)}>
      <p className="text-left text-[21px] leading-normal text-pretty tiny:text-[19px] low:text-[17px]">{text}</p>
      <div className="mt-5 flex flex-wrap-reverse items-center justify-between gap-x-3 gap-y-1 low:mt-2">
        <div className="flex min-h-12 max-w-full items-center">{hint}</div>
        <YourLine className="ml-auto max-w-48 grow basis-36" />
      </div>
    </div>
  )
}

/** Scene front: a moment in plain words. What one could say, in his own language, is a hint. */
export function SceneFront({ note, onHint }: { note: Note; onHint: () => void }) {
  const { face } = useFace()
  const t = useT('study').faces
  const [hint, setHint] = useState(false)
  return (
    <Moment
      text={note.scene ?? ''}
      hint={
        hint ? (
          <Hint className="text-[17px] leading-snug text-muted">“{face(note).meaning}”</Hint>
        ) : (
          <FrontButton
            onClick={() => {
              setHint(true)
              onHint()
            }}
            icon={<Lightbulb size={15} />}
          >
            {t.anIdea}
          </FrontButton>
        )
      }
    />
  )
}

/** What was said to him, on the answer side: their bubble, to hear again. */
export function TheySaid({ note }: { note: Note }) {
  const { face, targetLang } = useFace()
  const t = useT('study').faces
  return (
    <Bubble by="them" className="flex items-center gap-3 py-2 pl-2.5 pr-4 text-[15px] leading-snug">
      <span className="sr-only">{t.theySaid}</span>
      <PlayButton src={note.audio} size="sm" />
      <div className="min-w-0 flex-1">
        <div lang={targetLang} className="font-semibold">
          <WholeWords r={note.r} />
        </div>
        <div className="text-muted khmer:text-[17px] khmer:text-fg">{face(note).meaning}</div>
      </div>
    </Bubble>
  )
}

/**
 * "You could say": one right answer, the hero of a reply or scene card's answer side, in his bubble. A phrase like any other
 * (PhraseTop), and as wide as the page, so its sound is where it is on every card. `build`: the note it is, to build it up;
 * `buildStrong` points at that: he keeps missing this one.
 */
export function CouldSay({
  r,
  meaning,
  script,
  audio,
  audioSlow,
  drawing,
  build,
  buildStrong,
}: {
  r: string
  meaning: string
  script?: string | false
  audio?: string
  audioSlow?: string
  /** The note whose drawing goes with it. */
  drawing?: string
  build?: Note
  buildStrong?: boolean
}) {
  const t = useT('study').faces
  const buildUp = useBuildUp(build, { strong: buildStrong, inBubble: true })
  return (
    <Bubble by="you" wide className="flex flex-col gap-1 px-4 pb-4 pt-3 text-center low:px-3.5 low:pb-3 low:pt-1.5">
      {/* Where there's little height, his answer and its sound need the room. */}
      <div className="low:sr-only">
        <BubbleLabel>{t.youCouldSay}</BubbleLabel>
      </div>
      <PhraseTop drawing={drawing} r={r} meaning={meaning} script={script} audio={audio} slow={audioSlow} under={buildUp.button} piece={buildUp.piece} />
    </Bubble>
  )
}

/** Under the talk: his answer word by word, then the note about the phrase. `theirs`: that is the one they said, not his answer. */
function About({ words, note, theirs, onWord }: { words?: WordChip[]; note: Note; theirs?: boolean; onWord: (km: string) => void }) {
  const t = useT('phrases').note
  return (
    <>
      {words && words.length > 1 && (
        <div className="mt-2 w-full">
          <WordChips words={words} onWord={onWord} />
        </div>
      )}
      {note.note && (
        <div className={cn('mt-1', BOX)}>
          <BoxText label={theirs ? t.aboutTheirs : undefined}>
            <RomanText segments={note.note} />
          </BoxText>
        </div>
      )}
    </>
  )
}

/** Reply back: the talk goes on. What they said, then one answer. */
export function ReplyBack({ note, showKhmer, onWord }: { note: Note; showKhmer: boolean; onWord: (km: string) => void }) {
  const { face } = useFace()
  const reply = note.reply
  if (!reply) return <NoteBack note={note} showKhmer={showKhmer} onWord={onWord} className="w-full" />
  const { meaning, script } = face(reply)
  return (
    <div className="flex w-full flex-col gap-2.5">
      <TheySaid note={note} />
      <CouldSay r={reply.r} meaning={meaning} script={showKhmer && script} audio={reply.audio} audioSlow={reply.audioSlow} drawing={reply.noteId} />
      <AlsoAnswers note={note} />
      <About words={reply.words} note={note} theirs onWord={onWord} />
    </div>
  )
}

/** Scene back: the moment, one answer, others that also work, and what they may say to it. */
export function SceneBack({ note, buildStrong, showKhmer, onWord }: { note: Note; buildStrong?: boolean; showKhmer: boolean; onWord: (km: string) => void }) {
  const { face, targetLang } = useFace()
  const n = useT('phrases').note
  const { meaning, script } = face(note)
  const voice = noteAudio(note, 'scene')
  return (
    <div className="flex w-full flex-col gap-2.5">
      {note.scene && <p className="mb-1 text-left text-[15px] leading-normal text-muted text-pretty">{note.scene}</p>}
      <CouldSay
        r={note.r}
        meaning={meaning}
        script={showKhmer && script}
        audio={voice.audio}
        audioSlow={voice.slow}
        drawing={note.id}
        build={note}
        buildStrong={buildStrong}
      />
      <AlsoWorks ids={note.also} shown={note.r} />
      {note.reply && note.reply.by !== 'you' && (
        <Bubble by="them" className="px-3.5 py-2 text-[15px] leading-snug">
          <BubbleLabel>{n.theirReply}</BubbleLabel>
          <KhmerBit r={note.reply.r} audio={note.reply.audio} lang={targetLang} className={`${LINE_44} py-0.5`} />
          <div className="text-muted khmer:text-[17px] khmer:text-fg">{face(note.reply).meaning}</div>
        </Bubble>
      )}
      <About words={note.words} note={note} onWord={onWord} />
    </div>
  )
}

// ---------------------------------------------------------------- the first of a kind

/** A new name in December 2026, when the cards got their head (decisions/0024): whoever knew them from before reads it once more. */
const SEEN_KEY = (kind: PracticeKind) => `kd-task-seen-${kind}`

/** Whether this is the first card of its kind on this phone, asked once. */
function firstOf(kind: PracticeKind): boolean {
  try {
    if (localStorage.getItem(SEEN_KEY(kind)) === '1') return false
    localStorage.setItem(SEEN_KEY(kind), '1')
    return true
  } catch {
    return false // storage off: don't nag on every card
  }
}

/** One sentence under the head of the first card of each practice kind: this isn't a sentence to translate. */
export function FirstTime({ kind, className }: { kind: PracticeKind; className?: string }) {
  const t = useT('cards').first
  const [first] = useState(() => firstOf(kind))
  if (!first) return null
  return <p className={cn('w-full text-[15px] leading-snug text-muted text-pretty', className)}>{t[kind]}</p>
}
