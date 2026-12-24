import { useCallback, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { dialogueAudio, type Dialogue } from '@shared/content'
import { Art } from '../../components/Art'
import { useListPlace } from '../../components/phrases/useListPlace'
import { ConversationEnd } from '../../components/play/ConversationEnd'
import { ConversationFront } from '../../components/play/ConversationFront'
import { PlayGate, Waiting } from '../../components/play/PlayGate'
import { Round } from '../../components/play/Round'
import { useRoundSound } from '../../components/play/useRoundSound'
import { SaidFront, SideHeading } from '../../components/study/SideHeading'
import { taskOf } from '../../components/study/TaskHead'
import type { FrontAction } from '../../components/study/TurnFront'
import { BackScreen } from '../../components/ui/BackScreen'
import { useLeave } from '../../components/ui/useLeave'
import { getNote } from '../../lib/content'
import { useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { usePlayData, type PlayData } from '../../lib/play/data'
import { conversations, freshest, hasPart, nextConversation } from '../../lib/play/part'
import { lately, remember } from '../../lib/play/round'
import type { TurnStep } from '../../lib/studySession'

/** Your part: the conversations he has met that have a role for him. */
export default function Part() {
  return (
    <PlayGate game="part" live>
      {(d) => <List {...d} />}
    </PlayGate>
  )
}

function List({ deck, met }: PlayData) {
  useListPlace('part', true, { tab: false })
  const t = useT('play')
  const { face } = useFace()
  // Ones he hasn't played yet first, then the one longest ago. As it was when the list opened: no row moves under his finger.
  const [used] = useState(() => lately('part'))
  const list = freshest(conversations(deck, met), used)
  // The rest, which he hasn't met: each one's own page lets him play it too.
  const all = deck.themes.find((th) => th.id === 'talk')
  return (
    <BackScreen title={t.strip.part} back="/" backLabel={useT('common').back}>
      <ul className="pt-1">
        {list.map((n) => (
          <li key={n.id} data-note-id={n.id} className="border-b border-line">
            <Link to={`/play/part/${n.id}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-surface-2 active:bg-surface-2">
              <Art noteId={n.id} className="size-14" />
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-semibold leading-snug">{face(n).meaning}</span>
                <span className="mt-0.5 block text-[15px] leading-snug text-muted">{t.part.yourLines(n.lines.filter((l) => l.you).length)}</span>
              </span>
              <ChevronRight size={18} aria-hidden className="shrink-0 text-faint" />
            </Link>
          </li>
        ))}
      </ul>
      {all && (
        <Link to={`/phrases?theme=${all.id}`} className="mb-8 mt-4 flex min-h-14 items-center gap-3 rounded-card border border-line bg-surface px-4 py-2.5 transition-colors hover:bg-surface-2 active:bg-surface-2">
          <span aria-hidden>{all.emoji}</span>
          <span className="min-w-0 flex-1 text-[15px] font-semibold">{all.label}</span>
          <ChevronRight size={18} aria-hidden className="shrink-0 text-muted" />
        </Link>
      )}
    </BackScreen>
  )
}

/** One conversation, with him in his role. Any that has one: its own page links here too, met or not. */
export function PartOne() {
  const { id = '' } = useParams()
  const data = usePlayData()
  if (!data) return <Waiting />
  const note = getNote(data.deck, id)
  return note && hasPart(note) ? <Play key={id} data={data} note={note} /> : <Navigate to="/play/part" replace />
}

/** `data` and `note` as they were when it opened: a deck arriving meanwhile must not change the lines under him. */
function Play(opened: { data: PlayData; note: Dialogue }) {
  const [{ data, note }] = useState(opened)
  const navigate = useNavigate()
  const leave = useLeave('/play/part')
  const t = useT('play').part
  const name = useT('play').strip.part
  /** How often he has started it: Again starts it afresh. */
  const [take, setTake] = useState(1)
  const [over, setOver] = useState(false)
  const [action, setAction] = useState<FrontAction | null>(null)
  const [turn, setTurn] = useState<TurnStep | null>(null)
  useRoundSound(useMemo(() => dialogueAudio(note), [note]))
  const onDone = useCallback(() => {
    remember('part', note.id)
    setOver(true)
  }, [note])

  if (over) {
    const next = nextConversation(data.deck, data.met, note.id, lately('part'))
    const again = {
      label: t.again,
      run: () => {
        setTake(take + 1)
        setTurn(null)
        setOver(false)
      },
    }
    // In place of this one, so closing goes back to the list, or to the phrase he came from.
    return <ConversationEnd note={note} onClose={leave} actions={next ? [{ label: t.next, run: () => navigate(`/play/part/${next.id}`, { replace: true }) }, again] : [again]} />
  }
  return (
    // How far along the conversation is, the card shows itself, line by line.
    <Round name={name} step={take} done={0} of={1} onClose={leave} big={action} task={taskOf(note, 'turn', turn)}>
      <SideHeading>
        <SaidFront note={note} kind="turn" />
      </SideHeading>
      <ConversationFront key={take} deck={data.deck} note={note} onStep={setTurn} onAction={setAction} onDone={onDone} />
    </Round>
  )
}
