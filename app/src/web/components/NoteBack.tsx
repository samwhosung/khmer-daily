import type { ReactNode } from 'react'
import { Maximize2 } from 'lucide-react'
import { noteAudio, situationOf, type CardKind, type Note } from '@shared/content'
import { cn } from '../lib/cn'
import { getNote, useDeck } from '../lib/content'
import { useFace } from '../lib/course'
import { useT } from '../lib/i18n'
import { BOX, BoxLabel, BoxText } from './BoxRow'
import { HowToRead, useNewToSpelling } from './intro/HowToRead'
import { CopyIcon } from './phrases/CopyButton'
import { PhraseTop } from './PhraseTop'
import { KhmerBit, LINE_44, RomanText } from './RomanText'
import { buildSteps, useBuildUp } from './study/BuildUp'
import { SoundTrouble } from './study/SoundTrouble'
import { WordChips } from './WordChips'

/**
 * A phrase with everything about it: the answer side of a card, a first look, its page. Always in the same order, so that nothing
 * on top changes from phrase to phrase: the drawing, its words, its sound (PhraseTop); then its words one by one, and in one box what
 * else there is to know, each with its label.
 */
export function NoteBack({
  note,
  meaningFirst,
  showKhmer = true,
  side,
  others,
  about,
  build = side !== 'listen',
  buildStrong,
  theirs,
  onWord,
  onShowKhmer,
  voices,
  copyReply,
  className,
}: {
  note: Note
  /** The card this answers, if any. It picks the voice: 'say' uses the male model voice. */
  side?: CardKind
  /** Other phrases that are right too: they go right under this one. */
  others?: ReactNode
  /**
   * Also gives its situation. 'heard', on the answer side of a listen card: the one it was just said to him in. true: his own, so a
   * phrase that answers a question comes with that question and whoever asks it, as on its Say front; its `ctx` is about somebody
   * else who says it, somewhere else. A function makes that question a way there. Not on the answer side of a Say card, where all
   * of that is the question and stays on top (CardCue).
   */
  about?: 'heard' | true | ((question: Note, text: string) => ReactNode)
  /** Offers "Build it up", for a phrase with steps. That's for saying it, so not on a listen card. */
  build?: boolean
  /** Points at "Build it up": he keeps missing this phrase. */
  buildStrong?: boolean
  /** Somebody else has just said it: their voice is ink, orange is his (decisions/0024). */
  theirs?: boolean
  /** For a listen card and a first look, where what it means is the news. On a say card it's how it goes. */
  meaningFirst?: boolean
  showKhmer?: boolean
  onWord?: (km: string) => void
  /** Makes the Khmer script a button that shows it big, to hand the phone to someone. */
  onShowKhmer?: () => void
  /** The phrase page's him / her switch: under “Show someone”, so that one stays high. */
  voices?: ReactNode
  /** His own answer can be copied, to send it (English Daily's phrase page). */
  copyReply?: boolean
  className?: string
}) {
  const voice = noteAudio(note, side ?? 'listen')
  const { face, targetLang } = useFace()
  const { meaning, script } = face(note)
  const t = useT('phrases')
  const { deck } = useDeck()
  const question = about && about !== 'heard' && deck && note.lead?.answers ? getNote(deck, note.lead.answers) : undefined
  const situation = about && (question ? question.lead?.hear : situationOf(note))
  const answers = question && `${t.page.answers} “${face(question).meaning}”`
  const buildUp = useBuildUp(build ? note : undefined, { strong: buildStrong })
  // On the phrase page he may be holding the phone out to someone: "Show someone" comes right under the play button, building it up after.
  const page = !!onShowKhmer
  const howToRead = useNewToSpelling() && !page
  return (
    <div className={cn('flex flex-col items-center gap-4 text-center tiny:gap-2.5', className)}>
      <PhraseTop
        drawing={note.id}
        r={note.r}
        meaning={meaning}
        script={showKhmer && !page && script}
        meaningFirst={meaningFirst}
        audio={voice.audio}
        slow={voice.slow}
        theirs={theirs}
        under={!page && buildUp.button}
        piece={buildUp.piece}
      />
      {/* Here and not as a line at the top (trust/Notices): that would lie on the phrase he now wants to read out. */}
      {page && <SoundTrouble files={[voice.audio, voice.slow, ...(build ? buildSteps(note) : []).map((s) => s.audio)].filter((f) => !!f)} className="-my-2" />}
      {page && script && (
        <button
          type="button"
          onClick={onShowKhmer}
          className="flex min-h-11 max-w-full flex-col justify-center items-center gap-0.5 rounded-2xl border border-line bg-surface px-6 py-2 transition-colors hover:bg-surface-2 active:bg-surface-2"
        >
          <span className="inline-flex items-center gap-2 text-[16px] font-semibold">
            <Maximize2 aria-hidden size={17} className="shrink-0" />
            {t.page.showThem}
          </span>
          {/* With big phone text the button itself has to fit above the tab bar; the script is one tap away. */}
          <span lang="km" className="text-[18px] text-muted low:hidden">
            {script}
          </span>
        </button>
      )}
      {page ? (
        <>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 empty:hidden">
            {voices}
            {others}
          </div>
          {buildUp.button}
        </>
      ) : (
        others
      )}
      {note.words.length > 1 && (
        <div className="w-full border-t border-line pt-4">
          <WordChips words={note.words} onWord={onWord} />
        </div>
      )}
      {(howToRead || situation || answers || note.reply || note.note) && (
        <div className={BOX}>
          {howToRead && <HowToRead />}
          {situation && (
            <BoxText label={t.note.situation}>
              <p data-cue>{situation}</p>
            </BoxText>
          )}
          {answers && (typeof about === 'function' ? about(question, answers) : <BoxText>{answers}</BoxText>)}
          {note.reply && (
            <div className="flex items-center gap-1 py-3 pl-4 pr-1.5">
              <div className="min-w-0 flex-1 pr-2.5">
                <BoxLabel>{note.reply.by === 'them' ? t.note.theirReply : t.note.reply}</BoxLabel>
                <InTheBox r={note.reply.r} audio={note.reply.audio} meaning={face(note.reply).meaning} lang={targetLang} />
              </div>
              {copyReply && note.reply.by !== 'them' && <CopyIcon text={note.reply.r} />}
            </div>
          )}
          {note.note && (
            <BoxText>
              <RomanText segments={note.note} />
            </BoxText>
          )}
        </div>
      )}
    </div>
  )
}

/** Another phrase in the box, such as what one answers: tap it to hear it. */
export function InTheBox({ r, audio, meaning, lang }: { r: string; audio?: string; meaning: string; lang?: string }) {
  return (
    <>
      <KhmerBit r={r} audio={audio} lang={lang} className={LINE_44} />
      <span className="text-muted khmer:text-[16px] khmer:text-fg"> — {meaning}</span>
    </>
  )
}
