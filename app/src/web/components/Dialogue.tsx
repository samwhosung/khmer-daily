import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ChevronDown } from 'lucide-react'
import { dialogueAudio, situationOf, type Dialogue, type DialogueLine } from '@shared/content'
import { dialogueKey, playAudio, useDialogueLine } from '../lib/audio'
import { cn } from '../lib/cn'
import { useDeck } from '../lib/content'
import { useFace } from '../lib/course'
import { useT } from '../lib/i18n'
import { PlayButton, SequencePlayButton, SequenceSlowButton, SlowButton, TAP_44 } from './ui/PlayButton'
import { Art, ART_ON_TOP } from './Art'
import { Bubble } from './Bubble'
import { SoundTrouble } from './study/SoundTrouble'
import { Roman, RomanText } from './RomanText'
import { WordChips } from './WordChips'

/** "Play the conversation" and its slow version: every line in order. */
function PlayAll({ note, size }: { note: Dialogue; size: 'xl' | 'lg' }) {
  const t = useT('study').dialogue
  return (
    <>
      <SequencePlayButton files={dialogueAudio(note)} seqKey={dialogueKey(note)} size={size} variant="ink" label={t.playAll} />
      {size === 'xl' && <LineDots note={note} />}
    </>
  )
}

/** One dot per line; the one playing grows. No text: he's listening. */
function LineDots({ note }: { note: Dialogue }) {
  const line = useDialogueLine(note)
  return (
    <div aria-hidden className="mt-5 flex h-2 items-center gap-1.5">
      {note.lines.map((_, i) => (
        <span
          key={i}
          className={cn(
            'h-1.5 rounded-full transition-all duration-200',
            line === i ? 'w-5 bg-fg' : 'w-1.5',
            line !== i && (line !== null && i < line ? 'bg-fg/45' : 'bg-faint'),
          )}
        />
      ))}
    </div>
  )
}

/** Listen front of a dialogue: hear the whole exchange, work out what's going on. */
export function DialogueFront({ note }: { note: Dialogue }) {
  return (
    <div className="flex flex-col items-center text-center">
      <PlayAll note={note} size="xl" />
      <SoundTrouble files={[...dialogueAudio(note), ...dialogueAudio(note, true)]} className="-mb-3 mt-2" />
      <SequenceSlowButton files={dialogueAudio(note, true)} seqKey={dialogueKey(note, true)} className="mt-6 low:mt-4" />
    </div>
  )
}

/**
 * One line of the transcript, a bubble on the side of whoever says it. A tap opens it in place, like a phrase of its own:
 * bigger, slow, and every word with its meaning.
 */
function Line({
  line,
  playing,
  open,
  onToggle,
  showKhmer,
  onWord,
  link,
}: {
  line: DialogueLine
  playing: boolean
  open: boolean
  onToggle: () => void
  showKhmer: boolean
  /** The word, and who says the line: a word plays in the same voice. */
  onWord: (word: string, spk: 'f' | 'm') => void
  /** Offer the phrase this line is. */
  link: boolean
}) {
  const { face, targetLang } = useFace()
  const t = useT('study').dialogue
  const { meaning, script } = face(line)
  const row = useRef<HTMLLIElement>(null)
  // The words of the last line would open below the screen.
  useEffect(() => {
    if (open) row.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [open])
  const text = (
    <>
      <span className={cn('flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider transition-colors', targetLang === 'en' && 'mb-1.5', playing ? 'text-accent' : 'text-muted')}>
        {line.who}
        {line.words && <ChevronDown aria-hidden size={14} className={cn('text-faint transition-transform duration-200', open && 'rotate-180')} />}
      </span>
      <Roman r={line.r} lang={targetLang} size={open ? 'text-[24px]' : 'text-[19px]'} className="mt-0.5" />
      {showKhmer && script && (
        <span lang="km" className="mt-0.5 block text-[15px] text-muted">
          {script}
        </span>
      )}
      <span className={cn('mt-0.5 block text-[15px] leading-snug khmer:text-[17px] khmer:text-fg', open ? 'text-fg' : 'text-muted')}>{meaning}</span>
    </>
  )
  return (
    <li ref={row} className="flex scroll-my-4 flex-col">
      <Bubble by={line.you ? 'you' : 'them'} className={cn('px-4 py-2.5', open && 'w-full')}>
        <div className="flex items-start gap-3">
          {line.words ? (
            <button type="button" aria-expanded={open} onClick={onToggle} className="min-w-0 flex-1 text-left">
              {text}
            </button>
          ) : (
            <div className="min-w-0 flex-1">{text}</div>
          )}
          {/* Inset by the playing halo, so it stays inside the column. */}
          <PlayButton src={line.audio} size="sm" label={t.playLine(line.r)} className="mt-3" />
        </div>
        {open && line.words && (
          <div className="mt-3 flex flex-col items-start gap-3 animate-fade">
            <WordChips words={line.words} onWord={(w) => onWord(w, line.spk)} single start />
            <div className="flex flex-wrap items-center gap-2">
              <SlowButton src={line.audioSlow} />
              {link && line.noteId && (
                <Link to={`/phrases/${line.noteId}`} className={cn(TAP_44, 'inline-flex h-9 items-center rounded-full bg-surface-2 px-3.5 text-[14px] font-medium text-muted hover:text-fg')}>
                  {t.openPhrase}
                </Link>
              )}
            </div>
          </div>
        )}
      </Bubble>
    </li>
  )
}

/**
 * A dialogue's answer side, also its phrase page: the title with its situation, play all, then the transcript, a chat: one bubble
 * per line (who, romanization, Khmer script small, English). One line at a time opens to its words. Without
 * `onWord` (a game, where a word's sheet would lead out of the round) a tap on a word plays it.
 */
export function DialogueBack({
  note,
  showKhmer = true,
  onWord,
  link = false,
  className,
}: {
  note: Dialogue
  showKhmer?: boolean
  onWord?: (word: string) => void
  /** A line that is a phrase of its own links to it (the phrase page only: elsewhere it would lead away). */
  link?: boolean
  className?: string
}) {
  const playing = useDialogueLine(note)
  const { face } = useFace()
  const { deck } = useDeck()
  const t = useT('study').dialogue
  const [open, setOpen] = useState<number | null>(null)
  const situation = situationOf(note)
  const playWord = (w: string, spk: 'f' | 'm') => {
    const word = deck?.lexicon[w]
    const audio = (spk === 'm' && word?.audioM) || word?.audio
    if (audio) void playAudio(audio)
  }
  return (
    <div className={cn('flex flex-col items-center gap-4', link && 'low:gap-2.5', className)}>
      {/* With very big phone text its first line has to be in sight. */}
      <Art noteId={note.id} className={cn(ART_ON_TOP, 'low:hidden')} />
      <div className="flex flex-col items-center gap-1 text-center text-balance">
        <div className="text-[24px] font-semibold leading-snug">{face(note).meaning}</div>
        {situation && (
          <p data-cue className="text-[15px] leading-snug text-muted">
            {situation}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <PlayAll note={note} size="lg" />
        <SequenceSlowButton files={dialogueAudio(note, true)} seqKey={dialogueKey(note, true)} />
      </div>
      {note.lines.some((l) => l.words) && <p className="-mb-1.5 text-center text-[13px] text-balance text-muted">{t.tapLine}</p>}
      <ol aria-label={t.transcript} className="flex w-full flex-col gap-2.5 pt-1 text-left">
        {note.lines.map((l, i) => (
          <Line
            key={i}
            line={l}
            playing={playing === i}
            open={open === i}
            onToggle={() => setOpen(open === i ? null : i)}
            showKhmer={showKhmer}
            onWord={onWord ?? playWord}
            link={link}
          />
        ))}
      </ol>
      {note.note && (
        <div className="w-full rounded-2xl bg-surface-2 px-4 py-3 text-left text-[15px] leading-relaxed">
          <RomanText segments={note.note} />
        </div>
      )}
    </div>
  )
}
