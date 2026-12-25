import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { ArrowLeft, Flag } from 'lucide-react'
import { dialogueAudio, isDialogue, noteAudio, ownVoice, phrasebookSide, type Deck, type Note } from '@shared/content'
import { SOUNDS_ON } from '../lib/app'
import { playAudio, playDialogue, prefetch, stopAudio, stopSequence } from '../lib/audio'
import { countHidden, getNote, studyOrder, useDeck } from '../lib/content'
import { cardAction, recordEvents } from '../lib/events'
import { cn } from '../lib/cn'
import { useFace } from '../lib/course'
import { useFlagged } from '../lib/flags'
import { useT } from '../lib/i18n'
import { firstRunDue } from '../lib/intro'
import { startCard } from '../lib/knowledge'
import { hasPart } from '../lib/play/part'
import { addRecent } from '../lib/recent'
import { isTricky, useNoteStatus, useStudyData } from '../lib/scheduler'
import { useSettings } from '../lib/settings'
import { soundsOfNote } from '../lib/sounds'
import { DeckError } from '../components/DeckError'
import { BOX_ROW, BoxRowText } from '../components/BoxRow'
import { DialogueBack } from '../components/Dialogue'
import { AskFriend } from '../components/help/AskFriend'
import { NoteBack } from '../components/NoteBack'
import { BrowseBar } from '../components/phrases/BrowseBar'
import { CopyButton } from '../components/phrases/CopyButton'
import { isFromList, phrasebookMemory as memory } from '../components/phrases/memory'
import { NoteProgress } from '../components/phrases/NoteProgress'
import { SaveButton } from '../components/phrases/SaveButton'
import { ShowThem } from '../components/phrases/ShowThem'
import { StrangerLine } from '../components/phrases/StrangerLine'
import { useSwipe, type SwipeDir } from '../components/phrases/useSwipe'
import { VoiceSwitch, type Voice } from '../components/phrases/VoiceSwitch'
import { SharePhrase } from '../components/share/SharePhrase'
import { useSheetParam } from '../components/word/useSheetParam'
import { FlagSheet } from '../components/study/FlagSheet'
import { SaidBack } from '../components/study/SideHeading'
import { SayIt } from '../components/sounds/SayIt'
import { SoundChips } from '../components/sounds/SoundChips'
import { useSettled } from '../components/ui/ActionBar'
import { Button } from '../components/ui/Button'
import { IconButton } from '../components/ui/IconButton'
import { isTyping } from '../components/ui/keys'
import { TAP_44 } from '../components/ui/PlayButton'
import { useLeave } from '../components/ui/useLeave'
import { useScrollToTop } from '../components/ui/useScrollToTop'
import { WordSheet } from '../components/word/WordSheet'

/**
 * The phrase he swiped (or arrowed) to: it slides in from that side and, once, autoplays.
 * Opening a phrase any other way does neither.
 */
let arrival: { id: string; dir: SwipeDir; pending: boolean } | null = null

/** The themes where a wrong phrase can do harm (`help` is Say English's emergencies): their pages say who wrote it. */
const MATTERS = ['health', 'emergency', 'help']

/**
 * What swiping goes through: the phrasebook list as he left it (search and theme filter)
 * when he came from it (`listed`), otherwise every note in study order.
 */
function useBrowseOrder(deck: Deck | null, noteId: string, fromList: boolean) {
  return useMemo(() => {
    if (!deck) return { ids: [] as string[], at: -1, listed: false }
    // Without the ones he has switched off meanwhile (Settings).
    const list = fromList ? (memory.list?.filter((id) => getNote(deck, id)) ?? null) : null
    const inList = list ? list.indexOf(noteId) : -1
    if (list && inList >= 0) return { ids: list, at: inList, listed: true }
    const ids = studyOrder(deck)
    return { ids, at: ids.indexOf(noteId), listed: false }
  }, [deck, noteId, fromList])
}

export default function Phrase() {
  const { noteId = '' } = useParams()
  useScrollToTop(noteId)
  const navigate = useNavigate()
  const location = useLocation()
  const { deck } = useDeck()
  const [settings] = useSettings()
  const { course } = useFace()
  const c = useT('common')
  const t = useT('phrases').page
  const play = useT('play').part
  const { aiWrote } = useT('stumbles')
  const flagged = useFlagged(noteId)
  const { flagged: youFlagged } = useT('study').flag
  const status = useNoteStatus(noteId)
  // The open word is part of the address, so Back from a phrase in its sheet returns to the sheet.
  const [word, openWord, closeWord] = useSheetParam('word')
  // "Show someone" too, so Back closes it and stays on the phrase.
  const [big, openBig, closeBig] = useSheetParam('big')
  const [flagging, setFlagging] = useState(false)
  const closeFlag = useCallback(() => setFlagging(false), [])
  const sheetOpen = word !== null || flagging || big !== null

  // A note nobody has started (skipped by the level or just far off) can jump the queue.
  const states = useStudyData()?.states
  const start = states && startCard(noteId, states)
  const learnNext = start ? () => void cardAction(start, 'prioritize') : undefined
  const hidden = Object.values(status).flatMap((s) => (s.suspended ? s.card.id : []))
  const showAgain = hidden.length ? () => void recordEvents(hidden.map((cardId) => ({ cardId, kind: 'unsuspend' }))) : undefined
  /** The phrase switched to the other voice; the say voice is the default for anything the learner says. */
  const [otherFor, setOtherFor] = useState<string | null>(null)

  const fromList = isFromList(location.state)
  const order = useBrowseOrder(deck, noteId, fromList)

  // Back to wherever he came from (the list keeps its place), or the phrasebook on a fresh open.
  // Swiping replaces the history entry, so Back skips every phrase swiped through.
  const back = useLeave('/phrases')
  // A double tap on the X of "Play your part" mustn't go on to press Back here, in the same corner.
  const settled = useSettled('opened')

  // Where a swipe goes from: ahead of `order` while a navigation is under way, so two quick
  // presses of → go two phrases on.
  const pos = useRef({ order, at: order.at })
  if (pos.current.order !== order) pos.current = { order, at: order.at }

  const go = useCallback(
    (dir: SwipeDir) => {
      const id = order.ids[pos.current.at + dir]
      if (!id) return
      pos.current.at += dir
      arrival = { id, dir, pending: true }
      if (fromList) memory.focusId = id
      stopAudio()
      navigate(`/phrases/${id}`, { replace: true, state: location.state })
    },
    [order, fromList, navigate, location.state],
  )

  const [area, setArea] = useState<HTMLDivElement | null>(null)
  const slide = useRef<HTMLDivElement>(null)
  useSwipe(area, slide, { can: (dir) => !!order.ids[pos.current.at + dir], onSwipe: go, disabled: sheetOpen })

  // ← / → on a keyboard.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (sheetOpen || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || isTyping(e.target)) return
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
      if (e.target instanceof Element && e.target.closest('[role=radiogroup]')) return // Him / Her
      e.preventDefault()
      go(e.key === 'ArrowRight' ? 1 : -1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheetOpen, go])

  // A conversation doesn't go on talking once he has left it.
  useEffect(() => stopSequence, [noteId])

  // Arrived by swiping: hear it straight away (a conversation plays all its lines), if autoplay is on.
  useEffect(() => {
    if (!deck || arrival?.id !== noteId || !arrival.pending) return
    arrival.pending = false
    const note = getNote(deck, noteId)
    if (!note || !settings.autoplay) return
    if (isDialogue(note)) void playDialogue(note)
    else void playAudio(noteAudio(note, phrasebookSide(note)).audio)
    // Only on arrival, not when settings change.
  }, [deck, noteId])

  // The neighbours' audio, so the next swipe plays instantly.
  useEffect(() => {
    if (!deck) return
    const near = [order.ids[order.at - 1], order.ids[order.at + 1]].map((id) => (id ? getNote(deck, id) : undefined))
    prefetch(near.flatMap((n) => (!n ? [] : isDialogue(n) ? dialogueAudio(n) : [noteAudio(n, phrasebookSide(n)).audio])))
  }, [deck, order])

  // Phrases he opens go to the top of the phrasebook; ones he only swipes past don't.
  const known = !!deck && !!getNote(deck, noteId)
  useEffect(() => {
    if (known && arrival?.id !== noteId) addRecent(noteId)
  }, [known, noteId])

  useEffect(() => () => void (arrival = null), [])

  if (!deck)
    return (
      <DeckError>
        <div aria-busy className="mt-16 h-72 animate-pulse rounded-card bg-surface-2" />
      </DeckError>
    )

  const note = getNote(deck, noteId)
  if (!note) {
    // Switched off, not missing: whoever learned it still has it.
    const off = countHidden((n) => n.id === noteId) > 0
    return (
      <div className="flex flex-col items-center px-6 py-20 text-center">
        <div aria-hidden className="text-[40px]">
          🍃
        </div>
        <p className="mt-3 text-[17px] font-semibold text-balance">{off ? t.switchedOff : t.gone}</p>
        <Link to={off ? '/settings' : '/phrases'} className="mt-5 inline-flex h-11 items-center rounded-full bg-surface-2 px-5 text-[15px] font-semibold">
          {off ? t.openSettings : t.backToPhrases}
        </Link>
        {/* A friend's link: the other deck (man or woman) has it, or it's 18+. */}
        <StrangerLine />
      </div>
    )
  }

  const side = otherFor === note.id ? 'listen' : phrasebookSide(note)
  // Say Khmer: his lines are in the learner's own kind of voice. Say English: the phrase is in `spk`'s voice, his answers in the other one.
  const sayVoice: Voice = (course === 'en' ? note.spk === 'm' : ownVoice(deck) === 'f') ? 'her' : 'him'
  const other: Voice = sayVoice === 'him' ? 'her' : 'him'
  const bothVoices = !!note.sayAudio && note.sayAudio !== note.audio
  const enter = arrival?.id === note.id ? arrival.dir : 0

  return (
    <div className="animate-rise">
      <div className={cn('-mx-2 flex items-center pb-2 pt-3', !settled && 'pointer-events-none')}>
        <IconButton label={c.back} onClick={back}>
          <ArrowLeft size={22} />
        </IconButton>
        <div className="flex min-w-0 flex-1 justify-center">
          {order.at >= 0 && <BrowseBar at={order.at} total={order.ids.length} counted={order.listed} onPrev={() => go(-1)} onNext={() => go(1)} />}
        </div>
        <SaveButton note={note} />
        <IconButton label={t.flag(isDialogue(note))} onClick={() => setFlagging(true)}>
          <Flag size={20} />
        </IconButton>
      </div>

      {/* The swipe area: as wide as the screen (a slide never shows a scrollbar), vertical scrolling stays native. */}
      <div ref={setArea} className="-mx-4 touch-pan-y touch-pinch-zoom overflow-x-clip px-4">
        <div ref={slide} key={note.id} className={enter === 1 ? 'animate-slide-next' : enter === -1 ? 'animate-slide-prev' : undefined}>
          <h1 className="sr-only">
            <SaidBack note={note} kind={side} />
          </h1>
          <div className="flex flex-col items-center gap-5 pt-2">
            {isDialogue(note) ? (
              <>
                <DialogueBack note={note} onWord={openWord} link className="w-full" />
                {hasPart(note) && (
                  <Button variant="secondary" size="lg" block onClick={() => navigate(`/play/part/${note.id}`)}>
                    {play.play}
                  </Button>
                )}
              </>
            ) : (
              // The Khmer is always here: it's what you show someone when the sounds don't land.
              <NoteBack
                note={note}
                side={side}
                // What only others say is in ink, as on its card (decisions/0024).
                theirs={note.dir === 'L'}
                about={(question, text) => (
                  // Back leads here again, and from here to the list.
                  <Link to={`/phrases/${question.id}`} state={location.state} className={BOX_ROW}>
                    <BoxRowText>{text}</BoxRowText>
                  </Link>
                )}
                build={note.dir.includes('S')}
                buildStrong={Object.values(status).some((s) => isTricky(s, settings))}
                onWord={openWord}
                onShowKhmer={() => openBig('1')}
                // Say English has no "Show someone", where Say Khmer has its Copy: the English goes into a chat from here.
                others={course === 'en' && <CopyButton text={note.r} size="sm" className={TAP_44} />}
                copyReply={course === 'en'}
                voices={
                  bothVoices && (
                    <VoiceSwitch
                      value={side === 'say' ? sayVoice : other}
                      onChange={(v) => {
                        setOtherFor(v === other ? note.id : null)
                        void playAudio(noteAudio(note, v === other ? 'listen' : 'say').audio)
                      }}
                    />
                  )
                }
                className="w-full"
              />
            )}
          </div>

          {MATTERS.includes(note.theme) && <p className="mt-4 px-4 text-center text-[14px] leading-snug text-muted text-balance">{aiWrote}</p>}

          {flagged && (
            <p className="mt-4 flex items-center justify-center gap-1.5 px-4 text-[14px] text-muted">
              <Flag size={14} aria-hidden /> {youFlagged}
            </p>
          )}

          <StrangerLine />

          {SOUNDS_ON && !isDialogue(note) && <SayItSection deck={deck} note={note} />}

          {/* Not for a stranger with a friend's link: he has none yet. */}
          {!firstRunDue() && (
            <>
              <h2 className="mb-2 mt-8 px-1 text-[15px] font-semibold">{t.yourProgress}</h2>
              <NoteProgress talk={isDialogue(note)} status={status} onLearnNext={learnNext} onShowAgain={showAgain} />
            </>
          )}
          <div className="mt-5 flex justify-center">
            <SharePhrase note={note} />
          </div>
          <AskFriend note={note} />
        </div>
      </div>

      <WordSheet km={word} onClose={closeWord} />
      <FlagSheet noteId={flagging ? note.id : null} onClose={closeFlag} />
      {big !== null && <ShowThem note={note} onClose={closeBig} />}
    </div>
  )
}

/** Record yourself saying the phrase against your own kind of voice, and its hard sounds, each linked to its guide. */
function SayItSection({ deck, note }: { deck: Deck; note: Note }) {
  const sounds = useMemo(() => soundsOfNote(deck, note), [deck, note])
  // "Say it to your phone" at the end of a session leads right here.
  const box = useRef<HTMLDivElement>(null)
  const { hash } = useLocation()
  useEffect(() => {
    if (hash === '#say') box.current?.scrollIntoView({ block: 'center' })
  }, [hash])
  return (
    <div ref={box} className="mt-8 flex flex-col gap-3">
      <SayIt model={note.sayAudio ?? note.audio} km={note.km} />
      <SoundChips sounds={sounds} />
    </div>
  )
}
