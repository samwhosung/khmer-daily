import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { Undo2 } from 'lucide-react'
import { DEFAULT_SETTINGS } from '@shared/api'
import { courseOf, cueFor, isDialogue, isPracticeKind, noteAudio, parseCardId, type CardKind, type CardRef, type Note } from '@shared/content'
import { Button, Spinner } from '../components/ui/Button'
import { WordSheet } from '../components/word/WordSheet'
import { IntroSheet } from '../components/intro/IntroSheet'
import { DeckError } from '../components/DeckError'
import { Unsaved } from '../components/trust/Unsaved'
import { DialogueFront } from '../components/Dialogue'
import { CardBack, ListenFront, SayFront, TrickyChip } from '../components/study/CardFaces'
import { CardCue } from '../components/study/CardCue'
import { FirstTime, ReplyFront, replyVoice, SceneFront } from '../components/study/PracticeFaces'
import { TurnFront, type FrontAction } from '../components/study/TurnFront'
import { useSettled } from '../components/ui/ActionBar'
import { isKeyboardControl, isTyping } from '../components/ui/keys'
import { IconButton } from '../components/ui/IconButton'
import { MoreBelow } from '../components/ui/MoreBelow'
import { useScrollToTop } from '../components/ui/useScrollToTop'
import { FlagSheet } from '../components/study/FlagSheet'
import { MoreSheet } from '../components/study/MoreSheet'
import { RatingBar } from '../components/study/RatingBar'
import { AllDone, SessionSummary } from '../components/study/SessionEnd'
import { SaidBack, SaidFront, SideHeading } from '../components/study/SideHeading'
import { SessionBar, StudyTopBar } from '../components/study/StudyTopBar'
import { TaskHead, taskOf } from '../components/study/TaskHead'
import { StudyToast } from '../components/study/StudyToast'
import { useStudySession } from '../components/study/useStudySession'
import { dialoguePlaying, playAudio, playDialogue, stopAudio, stopSequence } from '../lib/audio'
import { getNote, useDeck } from '../lib/content'
import { lookedBefore } from '../lib/firstLooks'
import { firstRunDue, introStore } from '../lib/intro'
import { activityOf } from '../lib/day'
import { buildQueue, dayStart, tomorrowsQueue, type StudyMode } from '../lib/scheduler'
import { useSettings } from '../lib/settings'
import { useStore } from '../lib/store'
import { checkWaiting, keepTurn, markHinted, openSession, revealCard } from '../lib/studySession'
import { useT } from '../lib/i18n'
import { phrasesIn, workDone, workLeft } from '../lib/work'

/** Today's cards, extra new ones on top, or extra practice cards. (The scheduler's listen/say-only modes have no UI.) */
type SessionMode = Extract<StudyMode, 'normal' | 'extra' | 'practice'>
const parseMode = (m: string | null): SessionMode => (m === 'extra' ? 'extra' : m === 'practice' ? 'practice' : 'normal')

/** The flag and ⋯ sheets are about the card they were opened for. */
type OpenSheet = { kind: 'word'; km: string } | { kind: 'flag' | 'more'; card: CardRef } | null

/**
 * What a card's front plays by itself (and on r / s): a listen card its clip (a dialogue every
 * line), a reply card what they say to him. Nothing on a say or scene front (it would give the
 * answer away); a your-turn card plays itself.
 */
function playFront(note: Note, kind: CardKind, reps: number, slow = false) {
  if (kind === 'listen') {
    if (isDialogue(note)) void playDialogue(note, slow)
    else void playAudio(slow ? note.audioSlow : note.audio)
  } else if (kind === 'reply') {
    const voice = replyVoice(note, reps)
    void playAudio(slow ? voice.slow : voice.audio)
  }
}

/** What the answer side plays: the phrase (the male model voice when he says it), his reply, or the whole conversation. */
function playBack(note: Note, kind: CardKind, slow = false) {
  if (isDialogue(note)) return void playDialogue(note, slow)
  if (kind === 'reply' && note.reply?.audio) return void playAudio(slow ? (note.reply.audioSlow ?? note.reply.audio) : note.reply.audio)
  const voice = noteAudio(note, kind)
  void playAudio(slow ? voice.slow : voice.audio)
}

/**
 * Somebody new who comes in by another door than Today (a friend's phrase link, then "Start now" or Stats, or the installed
 * app's shortcut) has the first run first: after one answer it would never come, and nobody would have asked him anything.
 * Looked at once, so that taking back his very first answer doesn't throw him out.
 */
export default function Study() {
  const [isNew] = useState(firstRunDue)
  return isNew ? <Navigate to="/" replace /> : <StudyScreen />
}

/** Full-screen study session. `?mode=extra`: a batch of new cards beyond today's. */
function StudyScreen() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const mode = parseMode(params.get('mode'))
  const { error, slow, deck } = useDeck()
  const t = useT('study')
  const [settings] = useSettings()
  const [sheet, setSheet] = useState<OpenSheet>(null)
  /** The guide, from "How do I read this?" under a newcomer's first phrases. */
  const reading = useStore(introStore).step !== null
  // Back out of the session with the guide open (a swipe on an iPhone): it doesn't come along to Today.
  useEffect(() => () => introStore.set({ step: null }), [])
  const s = useStudySession(mode, { paused: sheet !== null || reading })
  const { session } = s
  useScrollToTop(session?.startedAt)
  const card = session?.shown
  const revealed = !!session?.revealed
  /** A phrase he has never seen: the answer side first, and nothing to rate. */
  const look = !!card?.look
  /** The answer side is on screen. */
  const back = revealed || look
  const kind = card?.state.card.kind
  /** The first line of the question. A first look asks nothing: who says a phrase stands with the rest about it, only a conversation's line sets the scene. */
  const cue = useMemo(() => (card && kind && deck && !look ? cueFor(card.note, kind, (id) => getNote(deck, id)) : null), [card, kind, deck, look])
  const exit = useCallback(() => navigate('/'), [navigate])
  /** From the end screen: another batch, of new phrases or of practice cards. */
  const start = (next: 'extra' | 'practice') => (mode === next ? openSession(mode, { fresh: true }) : setParams({ mode: next }))
  const closeSheet = useCallback(() => setSheet(null), [])
  /**
   * A card with steps (your turn) drives the big button itself until it's done. Keyed by when the
   * card was shown: its own effects run before this component's, so resetting this on a new card
   * would wipe what the card just set.
   */
  const [stepAction, setStepAction] = useState<{ at: number; action: FrontAction | null } | null>(null)
  /** Closed after the first look, before the question, it comes up as a first look once more. */
  const again = useMemo(() => !!card?.look && lookedBefore(card.note.id), [card])
  const lookTask = look && (again ? 'lookAgain' : 'look')
  const task = lookTask ? lookTask : card && kind ? taskOf(card.note, kind, session?.turn) : null
  const cards = useT('cards')
  const action = look ? { label: t.firstLook.next, run: s.goOn } : card && stepAction?.at === card.shownAt ? stepAction.action : null
  const onAction = useCallback(
    (a: FrontAction | null) => {
      if (card) setStepAction({ at: card.shownAt, action: a })
    },
    [card],
  )

  // A new card (or back on it): a listen or reply card speaks for itself, a first look too. A
  // conversation still going from the last card stops.
  // (A your-turn card starts its own conversation, which replaces any other; its effect runs first.)
  useEffect(() => {
    if (card?.state.card.kind !== 'turn') stopSequence()
    if (!card || !settings.autoplay) return
    if (card.look) playBack(card.note, card.state.card.kind)
    else if (!revealed) playFront(card.note, card.state.card.kind, card.state.reps)
    // Only when the card changes, not when settings do or when it's revealed.
  }, [card])

  useEffect(() => stopAudio, [])

  // A new card and its answer open at the top, however far down he was.
  const main = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (main.current) main.current.scrollTop = 0
  }, [card?.shownAt, back])

  // The second tap of a double tap that brought this card up (Undo in the message, "Check it now") doesn't open it.
  const settled = useSettled(String(card?.shownAt))

  const reveal = useCallback(() => {
    if (!card || back) return
    revealCard()
    const k = card.state.card.kind
    // A conversation already playing carries on, now with its transcript; a your-turn card has just played.
    if (settings.autoplay && k !== 'turn' && !(isDialogue(card.note) && dialoguePlaying(card.note))) playBack(card.note, k)
  }, [card, back, settings.autoplay])

  /** The big button and Space before the answer: the card's next step, or the answer. */
  const primary = useCallback(() => (action ? action.run() : reveal()), [action, reveal])

  /** r / s: the voice for what's on screen. Never on a say or scene front, which would give the answer away. */
  const play = useCallback(
    (slow: boolean) => {
      if (!card) return
      if (back) playBack(card.note, kind!, slow)
      else playFront(card.note, kind!, card.state.reps, slow)
    },
    [card, kind, back],
  )
  /** After a hint, Not yet is the honest answer (marked, and Space's). */
  const suggest = session?.hinted ? 1 : undefined

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (sheet || reading || e.metaKey || e.ctrlKey || e.altKey || e.repeat || isTyping(e.target)) return
      const k = e.key.toLowerCase()
      if (k === 'u') return void s.undo() // also from the summary, to take back the last card
      if (!card) return
      if (k === ' ' || k === 'enter') {
        if (isKeyboardControl(e.target)) return // the focused button handles it
        e.preventDefault()
        if (revealed) void s.answer(suggest ?? 3)
        else primary()
      } else if (revealed && (k === '1' || k === '2')) void s.answer(k === '1' ? 1 : 3) // Not yet / Got it
      else if (k === 'r') play(false)
      else if (k === 's') play(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheet, reading, card, s, revealed, primary, play, suggest])

  const forecast = useMemo(() => {
    const d = s.data
    if (!d || card !== null) return null
    const now = Date.now()
    // In Today's words. In the morning one more phrase may be new and one less to say, or the other way round: the
    // deck's order is made again from what he met today (lib/plan.ts).
    const next = tomorrowsQueue(d.deck, d.log.events, d.settings, now)
    const tomorrow = workLeft(next.queue.cards, next.states)
    // Reviews left over from a catch-up day: nothing on top of those.
    if (buildQueue(d.deck, d.states, d.log.events, d.settings, now).catchUp?.all) return { tomorrow, extraNew: 0, extraPractice: 0 }
    return {
      tomorrow,
      extraNew: buildQueue(d.deck, d.states, d.log.events, d.settings, now, 'extra', { sessionStart: now }).counts.new,
      // Off in Settings (0 a day) means no "practice more" offers either.
      extraPractice:
        (d.settings.practicePerDay ?? DEFAULT_SETTINGS.practicePerDay ?? 0) > 0
          ? buildQueue(d.deck, d.states, d.log.events, d.settings, now, 'practice', { sessionStart: now }).counts.practice
          : 0,
    }
  }, [s.data, card])

  if ((error || slow) && !s.data)
    return (
      <div className="flex min-h-full flex-col items-center justify-center">
        <DeckError also={<Button variant="ghost" onClick={exit}>{t.backToToday}</Button>} />
      </div>
    )

  const onUndo = s.canUndo ? () => void s.undo() : undefined
  const undoToast = s.toast !== t.toast.alreadySynced ? onUndo : undefined

  if (session && card === null && forecast && s.data) {
    const done = session.steps.some((x) => x.kind === 'review')
    // The whole study day, as Today promised it, also when he closed the app in the middle.
    const day = dayStart(session.startedAt, s.data.settings)
    const answered = activityOf(s.data.log.events, s.data.settings, courseOf(s.data.deck)).get(day)?.ms ?? 0
    const looked = session.steps.reduce((sum, x) => sum + (x.kind === 'look' ? x.durationMs : 0), 0)
    return (
      // The end screen fills what the line about unsaved answers leaves, so that Done stays on the screen.
      <div className="flex min-h-full flex-col [&>:last-child]:min-h-0 [&>:last-child]:flex-1 low:[&>:last-child]:pt-14">
        {/* The bar is full, as a thin line: the fullest end takes the whole of a small phone. The last answer can be taken back here too, or the last card he hid: on the right, on the left it would look like the way out. */}
        {(done || onUndo) && (
          <div className="absolute inset-x-0 top-0 z-10 pt-safe">
            <SessionBar bar={1} label={t.topBar.progress} thin />
            {onUndo && (
              <IconButton label={t.topBar.undo} onClick={onUndo} className="absolute right-2 top-full mt-1">
                <Undo2 size={20} />
              </IconButton>
            )}
          </div>
        )}
        <Unsaved className="mx-auto mt-[calc(env(safe-area-inset-top)+60px)] w-[calc(100%-24px)] max-w-md shrink-0" />
        {done ? (
          <SessionSummary
            work={workDone(s.data.states, day)}
            ms={answered + looked}
            earlier={[...s.data.states.values()].some((x) => x.history.some((h) => h.at >= day && h.at < session.startedAt))}
            waiting={phrasesIn(session.waiting.map(parseCardId))}
            onCheckNow={checkWaiting}
            onDone={exit}
            onKeepGoing={() => start('extra')}
            extraNew={forecast.extraNew}
            extraPractice={forecast.extraPractice}
            onPractice={() => start('practice')}
          />
        ) : (
          <AllDone
            mode={mode}
            forecast={forecast.tomorrow}
            extraNew={mode === 'practice' ? 0 : forecast.extraNew}
            onExtra={() => start('extra')}
            onDone={exit}
            extraPractice={forecast.extraPractice}
            onPractice={() => start('practice')}
          />
        )}
      </div>
    )
  }

  const flagged = sheet?.kind === 'flag' ? sheet.card : null
  const more = sheet?.kind === 'more' ? sheet.card : null

  return (
    <div className="fixed inset-0 flex flex-col bg-bg">
      <TaskHead
        task={task}
        answered={revealed}
      >
      <StudyTopBar
        counts={s.counts}
        bar={session?.bar ?? 0}
        onExit={exit}
        onUndo={onUndo}
        onFlag={card ? () => setSheet({ kind: 'flag', card: card.state.card }) : undefined}
        onMore={card ? () => setSheet({ kind: 'more', card: card.state.card }) : undefined}
      />
      </TaskHead>

      <Unsaved className="mx-auto mb-1 mt-5 w-[calc(100%-24px)] max-w-xl shrink-0" />

      {/* Tap anywhere shows the answer; not on a your-turn card, where a stray tap would skip a turn. */}
      <main ref={main} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain" onClick={card && settled && !back && kind !== 'turn' ? reveal : undefined}>
        {card ? (
          <div key={card.shownAt} className="relative mx-auto flex min-h-full max-w-xl flex-col items-center px-5 pb-8 pt-6 tiny:pt-4">
            <SideHeading key={back ? 'back' : 'front'}>
              {back ? <SaidBack note={card.note} kind={kind!} look={lookTask} /> : <SaidFront note={card.note} kind={kind!} step={session?.turn} />}
            </SideHeading>
            {kind && !isPracticeKind(kind) && !back && <TrickyChip state={card.state} />}
            {/* A your-turn card has its own (it folds away once he starts). */}
            {kind && isPracticeKind(kind) && kind !== 'turn' && !back && <FirstTime kind={kind} className="mb-2" />}
            {/* A conversation grows from the top; everything else stands in the middle. */}
            <div className={back ? 'w-full' : `flex w-full flex-1 flex-col items-center pt-2 animate-fade ${kind === 'turn' ? '' : 'justify-center pb-4'}`}>
              {/* The cue is the first line of the question, right above the prompt (decisions/0010). */}
              {/* On an answer card it belongs to their bubble (ReplyFront). A listen card has it under the answer (NoteBack, DialogueBack). */}
              {cue && (back ? kind === 'say' || kind === 'reply' : kind !== 'reply') && <CardCue cue={cue} compact={back} left={back && kind === 'reply'} className={!back ? 'mb-6 tiny:mb-4 low:mb-2' : kind === 'reply' ? 'mb-2 low:hidden' : 'mb-4 low:mb-2'} />}
              {!back ? (
                kind === 'listen' ? (
                  isDialogue(card.note) ? (
                    <DialogueFront note={card.note} />
                  ) : (
                    <ListenFront note={card.note} spellingShown={settings.showRomanizationOnListen} />
                  )
                ) : kind === 'reply' ? (
                  <ReplyFront note={card.note} line={cue?.line} reps={card.state.reps} onHint={markHinted} />
                ) : kind === 'scene' ? (
                  <SceneFront note={card.note} onHint={markHinted} />
                ) : kind === 'turn' && isDialogue(card.note) ? (
                  <TurnFront
                    note={card.note}
                    autoplay={settings.autoplay}
                    from={session.turn}
                    onStep={keepTurn}
                    onAction={onAction}
                    onHint={markHinted}
                    onDone={reveal}
                  />
                ) : (
                  <SayFront note={card.note} state={card.state} />
                )
              ) : (
                <CardBack
                  note={card.note}
                  kind={kind!}
                  look={look}
                  state={card.state}
                  showKhmer={settings.showKhmerScript}
                  onWord={(km) => setSheet({ kind: 'word', km })}
                />
              )}
            </div>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-faint">
            <Spinner className="size-6" />
          </div>
        )}
        <MoreBelow />
      </main>

      <RatingBar
        cardKey={card?.shownAt}
        revealed={revealed}
        ready={!!card}
        show={task && task in cards.show ? cards.show[task as keyof typeof cards.show] : t.dialogue.goOn}
        onReveal={reveal}
        onRate={(r) => void s.answer(r)}
        action={revealed ? null : action}
        suggest={suggest}
      >
        {/* A second card hidden right after the first: the same words, but a message of its own, with its full time. */}
        <StudyToast key={session?.steps.length} text={s.toast} onUndo={undoToast} onDismiss={s.dismissToast} />
      </RatingBar>

      <IntroSheet />
      <WordSheet km={sheet?.kind === 'word' ? sheet.km : null} onClose={closeSheet} />
      <FlagSheet noteId={flagged?.noteId ?? null} cardKind={flagged?.kind} onClose={closeSheet} />
      <MoreSheet
        noteId={more?.noteId ?? null}
        onClose={closeSheet}
        // An ordinary answer, Easy: the phrase comes back in a week or two, and isn't asked again today.
        onKnown={look ? s.known : undefined}
        toSay={look && kind === 'listen' && card?.note.dir === 'LS'}
        onBury={() => more && void s.bury(more.id)}
        onSuspend={() => more && void s.suspend(more.id)}
      />
    </div>
  )
}
