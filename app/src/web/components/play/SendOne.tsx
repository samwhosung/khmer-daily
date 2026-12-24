import { useEffect, useState } from 'react'
import { noteAudio, type Note } from '@shared/content'
import { stopAudio } from '../../lib/audio'
import { useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { freshFirst, lately, newSeed, remember, seeded } from '../../lib/play/round'
import { Art } from '../Art'
import { CopyButton } from '../phrases/CopyButton'
import { Roman } from '../RomanText'
import { SoundTrouble } from '../study/SoundTrouble'
import { Button } from '../ui/Button'
import { PlayButton } from '../ui/PlayButton'

/**
 * A set of lines to text someone: one at a time, big, to copy into the chat. The ones that haven't come up
 * lately first. It plays only when he asks: they may be sitting next to him.
 */
export function SendOne({ notes }: { notes: Note[] }) {
  const [order] = useState(() => freshFirst(notes, lately('packs'), seeded(newSeed())))
  const [at, setAt] = useState(0)
  const note = order[at % order.length]
  const { audio } = noteAudio(note, 'say')
  const { face, targetLang } = useFace()
  const t = useT('play').packs
  const { target, meaning, script } = face(note)
  useEffect(() => remember('packs', note.id), [note])
  const next = () => {
    stopAudio() // or he'd hear this line under the next one
    setAt(at + 1)
  }
  return (
    <section className="flex w-full flex-col rounded-card border border-line bg-surface p-4 text-center">
      {/* As tall for a short line as for a long one, so the buttons stay where they are. */}
      <div key={note.id} aria-live="polite" className="flex min-h-88 flex-col items-center justify-center animate-fade short:min-h-76">
        <Art noteId={note.id} className="mb-3 size-36 short:size-28" />
        <Roman r={note.r} lang={targetLang} size="text-[28px]" small="text-[24px]" />
        {script && (
          <p lang="km" className="mt-1 text-[17px] text-muted">
            {script}
          </p>
        )}
        <p className="mt-1.5 text-[17px] leading-snug text-balance khmer:text-[19px]">{meaning}</p>
        <div className="mt-3">
          <PlayButton src={audio} />
        </div>
        <SoundTrouble files={[audio]} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <CopyButton key={note.id} text={script ?? target} variant="primary" size="lg" className="!px-4" />
        <Button variant="secondary" size="lg" onClick={next}>
          {t.another}
        </Button>
      </div>
    </section>
  )
}
