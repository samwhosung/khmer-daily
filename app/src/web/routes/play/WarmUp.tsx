import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, useParams } from 'react-router'
import { cueFor, dialogueAudio, isDialogue, noteAudio, type Deck, type Note, type Pack } from '@shared/content'
import { BOX, BoxText } from '../../components/BoxRow'
import { DialogueBack } from '../../components/Dialogue'
import { HearRow } from '../../components/HearRow'
import { InTheBox } from '../../components/NoteBack'
import { PhraseTop } from '../../components/PhraseTop'
import { ConversationFront } from '../../components/play/ConversationFront'
import { PlayGate } from '../../components/play/PlayGate'
import { Round, useTwoAnswers } from '../../components/play/Round'
import { RoundEnd } from '../../components/play/RoundEnd'
import { useRoundSound } from '../../components/play/useRoundSound'
import { CardCue } from '../../components/study/CardCue'
import { ListenFront, SayFront } from '../../components/study/CardFaces'
import { endPhrase, type EndPhrase } from '../../components/study/endPicks'
import { SaidBack, SaidFront, SideHeading } from '../../components/study/SideHeading'
import { SoundTrouble } from '../../components/study/SoundTrouble'
import { taskOf } from '../../components/study/TaskHead'
import type { FrontAction } from '../../components/study/TurnFront'
import { useLeave } from '../../components/ui/useLeave'
import { playAudio, stopAudio } from '../../lib/audio'
import { getNote } from '../../lib/content'
import { useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { canWarmUp, findPack, saidToHim, showsReply, warmedUp, warmUpNotes } from '../../lib/play/packs'
import { lately, remember } from '../../lib/play/round'
import { useSettings } from '../../lib/settings'
import type { TurnStep } from '../../lib/studySession'

/**
 * Warm up: what he knows of a set, in the order the evening goes, before he heads out. Phrases he hasn't met yet
 * (a set he has hardly begun) are shown to him, to hear and repeat: the first half. The second asks him for all of it,
 * right after or whenever he comes back: which ones he has been shown is remembered on this phone.
 */
export default function WarmUp() {
  const { id } = useParams()
  return (
    <PlayGate game="packs">
      {({ deck, met }) => {
        const pack = findPack(deck, id)
        const notes = pack && warmUpNotes(deck, pack, met)
        return notes && canWarmUp(pack, notes) ? <Play key={pack.id} deck={deck} pack={pack} notes={notes} met={met.seen} /> : <Navigate to={pack ? `/packs/${pack.id}` : '/packs'} replace />
      }}
    </PlayGate>
  )
}

/** The side of the phrase this is about: hers (or whoever says it to him), or his own. */
const sideOf = (pack: Pack, note: Note) => (saidToHim(pack, note) ? 'listen' : 'say')
const voiceOf = (pack: Pack, note: Note) => noteAudio(note, sideOf(pack, note))
/** What he could say to the round's `at`th line, if it shows that. */
const answerTo = (pack: Pack, notes: Note[], at: number) => (showsReply(pack, notes[at], notes.slice(at + 1)) ? endPhrase(notes[at], 'reply') : null)
const clipsOf = (pack: Pack, notes: Note[]): string[] =>
  notes.flatMap((note, i) => {
    if (isDialogue(note)) return dialogueAudio(note)
    const reply = answerTo(pack, notes, i)
    return reply ? [voiceOf(pack, note).audio, reply.audio] : [voiceOf(pack, note).audio]
  })

function Play({ deck, pack, notes: dealt, met }: { deck: Deck; pack: Pack; notes: Note[]; met: ReadonlySet<string> }) {
  const [notes] = useState(dealt)
  const leave = useLeave(`/packs/${pack.id}`)
  const t = useT('play')
  const labels = useT('cards').show
  const c = useT('common')
  const { firstLook } = useT('study')
  const [settings] = useSettings()
  const [at, setAt] = useState(0)
  const [turned, setTurned] = useState(false)
  /** Not the first round: he has seen them all. */
  const [again, setAgain] = useState(false)
  const [missed, setMissed] = useState<Note[]>([])
  /** What the big button does in a conversation, which goes line by line. */
  const [turn, setTurn] = useState<FrontAction | null>(null)
  /** ...and how far it is. */
  const [step, setStep] = useState<TurnStep | null>(null)
  const note: Note | undefined = notes[at]
  const [shownBefore] = useState(() => new Set(lately('shown')))
  const isNew = (n: Note) => !again && !met.has(n.id) && !shownBefore.has(n.id)
  const look = !!note && isNew(note)
  const shown = turned || look

  useRoundSound(useMemo(() => clipsOf(pack, notes), [pack, notes]))
  // A line said to him plays as it comes up, unless he turned that off. A conversation does it itself.
  useEffect(() => {
    if (!note || isDialogue(note)) return
    if (settings.autoplay && (look || saidToHim(pack, note))) void playAudio(voiceOf(pack, note).audio)
    else stopAudio()
  }, [pack, note, look, settings.autoplay])
  // A round that only showed him phrases was the first half: Today goes on offering this set until he has been asked.
  const beenThrough = !note && !notes.some(isNew)
  useEffect(() => void (beenThrough && remember('packs', warmedUp(pack))), [beenThrough, pack])

  const show = useCallback(() => setTurned(true), [])
  const next = () => {
    stopAudio()
    if (look) remember('shown', note.id)
    setTurned(false)
    setStep(null)
    setAt(at + 1)
  }
  const heard = !!note && saidToHim(pack, note)
  const answers = useTwoAnswers(
    (had) => {
      if (!had) setMissed([...missed, note])
      next()
    },
    heard ? t.round.hadMeaning : undefined,
    heard ? t.round.notYetMeaning : undefined,
  )

  const askAll = () => {
    setMissed([])
    setAgain(true)
    setAt(0)
  }

  if (!note) {
    const fresh = notes.filter(isNew).length
    if (fresh) return <RoundEnd title={t.packs.seen(fresh)} actions={[{ label: t.packs.sayThem, run: askAll }, { label: c.done, run: leave }]} />
    // A conversation isn't one thing he had or didn't.
    const asked = notes.filter((n) => !isDialogue(n)).length
    // "Go use one": lines of his own that he had, the last two, still in his ear.
    const his = notes.filter((n) => !saidToHim(pack, n) && !missed.includes(n)).flatMap((n) => endPhrase(n, 'say') ?? [])
    return (
      <RoundEnd
        title={t.packs.useOne}
        sub={asked ? t.round.score(asked - missed.length, asked) : undefined}
        missed={missed.flatMap((n) => endPhrase(n, sideOf(pack, n)) ?? [])}
        max={3}
        // He's on his way out: being done is the big button here.
        actions={[
          { label: c.done, run: leave },
          { label: t.round.again, run: askAll },
        ]}
      >
        {his.length > 0 && (
          <div className="mt-4 w-full short:mt-2">
            {his.slice(-2).map((p) => (
              <HearRow key={p.r} phrase={p} />
            ))}
          </div>
        )}
      </RoundEnd>
    )
  }

  const talk = isDialogue(note)
  const reveal = () => {
    show()
    if (settings.autoplay && !saidToHim(pack, note)) void playAudio(voiceOf(pack, note).audio)
  }
  return (
    <Round
      name={t.packs.warmUp}
      step={at}
      done={at}
      of={notes.length}
      onClose={leave}
      // After a conversation there's nothing to rate, so nothing is asked.
      task={look ? 'look' : !talk ? sideOf(pack, note) : shown ? null : taskOf(note, 'turn', step)}
      answered={turned}
      big={look ? { label: firstLook.next, run: next } : !talk ? { label: labels[sideOf(pack, note)], run: reveal } : shown ? { label: t.round.next, run: next } : turn}
      answers={shown && !talk && !look ? answers : null}
    >
      <SideHeading key={shown ? 'back' : 'front'}>
        {shown ? <SaidBack note={note} kind={sideOf(pack, note)} look={look && 'look'} /> : <SaidFront note={note} kind={talk ? 'turn' : sideOf(pack, note)} />}
      </SideHeading>
      {talk ? (
        shown ? (
          <DialogueBack note={note} showKhmer={settings.showKhmerScript} className="w-full animate-fade" />
        ) : (
          <ConversationFront deck={deck} note={note} onStep={setStep} onAction={setTurn} onDone={show} />
        )
      ) : shown ? (
        <Answer deck={deck} pack={pack} note={note} reply={answerTo(pack, notes, at)} look={look} showKhmer={settings.showKhmerScript} />
      ) : (
        <Question deck={deck} pack={pack} note={note} />
      )}
    </Round>
  )
}

/** The study screen's own fronts: a line said to him to understand (never with its drawing), or one of his to say. */
function Question({ deck, pack, note }: { deck: Deck; pack: Pack; note: Note }) {
  const side = sideOf(pack, note)
  const cue = cueFor(note, side, (id) => getNote(deck, id))
  return (
    <>
      {cue && <CardCue cue={cue} className="mb-6" />}
      {side === 'listen' ? <ListenFront note={note} spellingShown={false} /> : <SayFront note={note} />}
    </>
  )
}

/** Shorter than a card's answer side: the phrase, and what he says back. The rest is on the phrase's page. */
function Answer({ deck, pack, note, reply, look, showKhmer }: { deck: Deck; pack: Pack; note: Note; reply: EndPhrase | null; look: boolean; showKhmer: boolean }) {
  const voice = voiceOf(pack, note)
  const { face, targetLang } = useFace()
  const { meaning, script } = face(note)
  const t = useT('phrases').note
  const heard = sideOf(pack, note) === 'listen'
  // On a line of his own the question stays on top, as on a study card.
  const cue = !heard && !look && cueFor(note, 'say', (id) => getNote(deck, id))
  return (
    <div className="flex w-full flex-col items-center gap-4 animate-fade tiny:gap-2.5">
      {cue && <CardCue cue={cue} compact />}
      <PhraseTop drawing={note.id} r={note.r} meaning={meaning} script={showKhmer && script} meaningFirst={look || heard} audio={voice.audio} slow={voice.slow} theirs={heard && !look} />
      <SoundTrouble files={[voice.audio, voice.slow, ...(reply ? [reply.audio] : [])]} />
      {reply && (
        <section aria-label={t.reply} className={BOX}>
          <BoxText label={t.reply}>
            <InTheBox r={reply.r} audio={reply.audio} meaning={face(reply).meaning} lang={targetLang} />
          </BoxText>
        </section>
      )}
    </div>
  )
}
