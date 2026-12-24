import { useState } from 'react'
import { Lightbulb, Type } from 'lucide-react'
import { isDialogue, noteAudio, type CardKind, type Note } from '@shared/content'
import { useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { isTricky, type CardState } from '../../lib/scheduler'
import { useSettings } from '../../lib/settings'
import { Art } from '../Art'
import { DialogueBack } from '../Dialogue'
import { NoteBack } from '../NoteBack'
import { Roman } from '../RomanText'
import { Chip } from '../ui/Chip'
import { PlayButton, SlowButton } from '../ui/PlayButton'
import { FrontButton } from './FrontButton'
import { Hint } from './Hint'
import { AlsoRight } from './OtherWays'
import { ReplyBack, SceneBack } from './PracticeFaces'
import { SoundTrouble } from './SoundTrouble'

const useTricky = (state: CardState | undefined) => {
  const [settings] = useSettings()
  return !!state && isTricky(state, settings)
}

/** Where practice cards have their chip: this phrase keeps slipping. */
export function TrickyChip({ state }: { state: CardState }) {
  const t = useT('study').faces
  return useTricky(state) ? <Chip className="font-semibold text-fg">{t.tricky}</Chip> : null
}

/** Listen front: the voice, and nothing else that's big (what to do is in the head, TaskHead). Spelling is optional help. */
export function ListenFront({ note, spellingShown }: { note: Note; spellingShown: boolean }) {
  const voice = noteAudio(note, 'listen')
  const { targetLang } = useFace()
  const t = useT('study').faces
  const [spelled, setSpelled] = useState(spellingShown)
  return (
    <div className="flex flex-col items-center text-center">
      <PlayButton src={voice.audio} size="xl" variant="ink" label={t.playAgain} />
      <SoundTrouble files={[voice.audio, voice.slow]} className="-mb-4 mt-2" />
      {/* Reserved line, so showing a spelling that fits on it doesn't move anything. */}
      <div className="mt-2 flex min-h-12 items-center justify-center p-2 low:mt-0 low:min-h-3 low:p-1">
        {spelled &&
          (spellingShown ? (
            <Roman r={note.r} lang={targetLang} size="text-[24px]" />
          ) : (
            <Hint>
              <Roman r={note.r} lang={targetLang} size="text-[24px]" />
            </Hint>
          ))}
      </div>
      <div className="flex items-center gap-2">
        <SlowButton src={voice.slow} />
        {!spelled && (
          <FrontButton onClick={() => setSpelled(true)} icon={<Type size={15} />}>
            {t.showSpelling}
          </FrontButton>
        )}
      </div>
    </div>
  )
}

/**
 * Say front: the drawing, and in quotation marks what to say. On a tricky phrase its first word is
 * free: it is often all he needs to get going.
 */
export function SayFront({ note, state }: { note: Note; state?: CardState }) {
  const { face, targetLang } = useFace()
  const t = useT('study').faces
  const [first, ...rest] = note.r.split(' ')
  const canHint = useTricky(state) && rest.length > 0 // one word would be the whole answer
  const [hinted, setHinted] = useState(false)
  return (
    <div className="flex flex-col items-center text-center">
      <Art noteId={note.id} className="mb-4 size-36 short:mb-3 short:size-28 tiny:size-20 low:mb-2 low:size-15" />
      <div className="text-[30px] font-semibold leading-tight tracking-tight text-balance before:content-['“'] after:content-['”'] short:text-[26px] low:text-[22px]">{face(note).meaning}</div>
      {canHint && (
        <div className="mt-3 flex h-11 items-center">
          {hinted ? (
            <Hint>
              <Roman r={`${first} …`} lang={targetLang} size="text-[22px]" />
            </Hint>
          ) : (
            <FrontButton onClick={() => setHinted(true)} icon={<Lightbulb size={15} />}>
              {t.firstWord}
            </FrontButton>
          )}
        </div>
      )}
    </div>
  )
}

/** The answer side of a study card. `look`: a first look at a new phrase, which he is to say after the voice. */
export function CardBack({ note, kind, look, state, showKhmer, onWord }: { note: Note; kind: CardKind; look?: boolean; state: CardState; showKhmer: boolean; onWord: (km: string) => void }) {
  const tricky = useTricky(state)
  const buildStrong = tricky || state.history.at(-1)?.rating === 1
  return (
    <div className="flex w-full flex-col items-center gap-6 animate-rise">
      {isDialogue(note) ? (
        <DialogueBack note={note} showKhmer={showKhmer} onWord={onWord} className="w-full" />
      ) : kind === 'reply' ? (
        <ReplyBack note={note} showKhmer={showKhmer} onWord={onWord} />
      ) : kind === 'scene' ? (
        <SceneBack note={note} buildStrong={buildStrong} showKhmer={showKhmer} onWord={onWord} />
      ) : (
        <NoteBack
          note={note}
          side={kind}
          // Every first look has the same order: what it means, then how it goes.
          meaningFirst={kind === 'listen' || look}
          about={look ? true : kind === 'listen' ? 'heard' : undefined}
          // What else would be right is for whoever has just said something.
          others={kind === 'say' && !look && <AlsoRight ids={note.same} shown={note.r} />}
          buildStrong={buildStrong}
          theirs={kind === 'listen' && !look}
          showKhmer={showKhmer}
          onWord={onWord}
          className="w-full"
        />
      )}
    </div>
  )
}
