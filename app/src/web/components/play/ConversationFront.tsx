import { cueFor, type Deck, type Dialogue } from '@shared/content'
import { getNote } from '../../lib/content'
import { useSettings } from '../../lib/settings'
import type { TurnStep } from '../../lib/studySession'
import { CardCue } from '../study/CardCue'
import { TurnFront, type FrontAction } from '../study/TurnFront'

const noop = () => {}

/** A conversation with him in his role: where it happens, then the study screen's your-turn card. `onStep`: how far it is, for the head (taskOf). */
export function ConversationFront({
  deck,
  note,
  onStep,
  onAction,
  onDone,
}: {
  deck: Deck
  note: Dialogue
  onStep: (step: TurnStep) => void
  onAction: (a: FrontAction | null) => void
  onDone: () => void
}) {
  const [{ autoplay }] = useSettings()
  const cue = cueFor(note, 'turn', (id) => getNote(deck, id))
  return (
    <>
      {cue && <CardCue cue={cue} className="mb-4" />}
      <TurnFront note={note} autoplay={autoplay} from={null} onStep={onStep} onAction={onAction} onHint={noop} onDone={onDone} />
    </>
  )
}
