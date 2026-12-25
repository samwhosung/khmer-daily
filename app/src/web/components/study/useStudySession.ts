import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Rating } from '@shared/api'
import { prefetch } from '../../lib/audio'
import { getNote } from '../../lib/content'
import { requestPersistence } from '../../lib/db'
import { logEvent, undoEvent } from '../../lib/events'
import { useT } from '../../lib/i18n'
import { cardSounds, saveSoundsForTomorrow } from '../../lib/nextSounds'
import { buildQueue, useStudyData, type StudyMode } from '../../lib/scheduler'
import { useStore } from '../../lib/store'
import {
  addStep,
  advance,
  answerTime,
  checkShown,
  dropStep,
  endLook,
  leaveSession,
  metToday,
  openSession,
  pauseClock,
  ratingOf,
  resumeClock,
  showNext,
  studySession,
  undoLook,
  type SessionStep,
} from '../../lib/studySession'

export type { SessionStep }

const PREFETCH_AHEAD = 3

/**
 * The running session of this mode (lib/studySession keeps it while he's on other screens).
 * `paused`: a sheet about the card on screen is open, so that card stays until it closes.
 */
export function useStudySession(mode: StudyMode, { paused = false } = {}) {
  const data = useStudyData()
  const t = useT('study').toast
  const [opened, setOpened] = useState<StudyMode | null>(null)
  const running = useStore(studySession)
  // Until this mode's session is open, the store may still hold another one (never painted).
  const session = opened === mode ? running : null
  const [toast, setToast] = useState<string | null>(null)
  const busy = useRef(false)

  useLayoutEffect(() => {
    openSession(mode)
    setOpened(mode)
    // A locked phone keeps this screen open, maybe overnight (checkShown starts the new day).
    const onVisibility = () => (document.visibilityState === 'hidden' ? pauseClock() : resumeClock())
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      leaveSession()
    }
  }, [mode])

  const clock = session?.clock
  const startedAt = session?.startedAt
  const queue = useMemo(
    () => (data && clock !== undefined ? buildQueue(data.deck, data.states, data.log.events, data.settings, clock, mode, { sessionStart: startedAt }) : null),
    [data, clock, mode, startedAt],
  )

  const shown = session?.shown

  // Pick the next card once the queue reflects the last answer (before paint: no flash between cards).
  useLayoutEffect(() => {
    if (!session || shown !== undefined || !data || !queue) return
    showNext(queue.cards, data.log.events, data.states, (id) => getNote(data.deck, id), data.deck.learner)
  }, [session, shown, data, queue])

  // The card on screen was answered on another device or changed on its phrase page, or he came
  // back on another day: move on. Not under an open sheet, which would then be about another phrase.
  useEffect(() => {
    if (data && !paused && !busy.current) checkShown(data.states, data.deck.learner)
  }, [shown, data, clock, paused])

  // Warm the cache for the next few cards' audio.
  useEffect(() => {
    if (!data || !queue || !shown) return
    const met = metToday()
    const files = queue.cards
      // One he met a moment ago has just played.
      .filter((c) => c.card.id !== shown.state.card.id && !met.has(c.card.noteId))
      .slice(0, PREFETCH_AHEAD)
      .flatMap((c) => {
        const note = getNote(data.deck, c.card.noteId)
        return note ? cardSounds(data.deck, note, c.card.kind) : []
      })
    prefetch(files)
  }, [shown, data, queue])

  // Done (the end screen is up): tomorrow's sounds, while there's a connection.
  const finished = !!session && shown === null && session.steps.some((x) => x.kind === 'review')
  useEffect(() => {
    if (!finished || !data) return
    // After the end screen is drawn (tomorrow's queue takes a moment to work out on a slow phone), and
    // also if he's off the screen by then: nothing to clean up.
    setTimeout(() => saveSoundsForTomorrow(data), 1000)
    // Once per finished session, not on every minute's new data.
  }, [finished])

  const act = useCallback(
    async (kind: Exclude<SessionStep['kind'], 'look'>, { rating, only, said = null }: { rating?: Rating; only?: string; said?: string | null } = {}) => {
      const s = studySession.get()
      if (!s?.shown || busy.current || (only && only !== s.shown.state.card.id)) return
      busy.current = true
      try {
        const { state } = s.shown
        const durationMs = answerTime(s, Date.now())
        // The next card shows as soon as the answer is in memory; the disk write finishes behind
        // it. Its upload waits a little, so that Undo works with an account too.
        const { event: e, saved } = await logEvent({ cardId: state.card.id, kind, ...(rating && { rating, durationMs }) }, { hold: true })
        saved.catch(() => {}) // lib/db.ts reported it, and trust/Unsaved tells him
        addStep({ eventId: e.id, cardId: e.cardId, kind, rating, wasNew: state.phase === 'new', durationMs })
        setToast(said)
        advance()
      } finally {
        busy.current = false
      }
    },
    [],
  )

  const undo = useCallback(async () => {
    const last = studySession.get()?.steps.at(-1)
    if (!last || busy.current) return
    if (last.kind === 'look') {
      setToast(null)
      return undoLook()
    }
    busy.current = true
    try {
      if (!(await undoEvent(last.eventId))) return setToast(t.alreadySynced)
      dropStep()
      setToast(null)
      advance(last.cardId)
    } finally {
      busy.current = false
    }
  }, [t])

  const last = session?.steps.at(-1)
  return {
    data,
    session,
    /** What today's queue holds, by cards: only data, for tests. */
    counts: queue?.counts ?? null,
    answer: useCallback(
      (rating: Rating) => {
        void requestPersistence() // again after real use, when browsers grant it more readily
        const card = studySession.get()?.shown?.state
        return act('review', { rating: card && data ? ratingOf(card, rating, data.states) : rating })
      },
      [act, data],
    ),
    /** On from a first look. A message about the card before goes with it. */
    goOn: useCallback(() => {
      setToast(null)
      endLook()
    }, []),
    /** On a first look: he knew the phrase before the app. An ordinary Easy. */
    known: useCallback(() => void act('review', { rating: 4, said: t.known }), [act, t]),
    /** Skip or hide the card he chose it for, never another one that has come up since. */
    bury: useCallback((cardId: string) => act('bury', { only: cardId, said: t.buried }), [act, t]),
    suspend: useCallback((cardId: string) => act('suspend', { only: cardId, said: t.suspended }), [act, t]),
    undo,
    /** Something to take back: a first look, or an answer the server doesn't have yet. */
    canUndo: !!last && (last.kind === 'look' || !!data?.log.unsynced.has(last.eventId)),
    toast,
    dismissToast: useCallback(() => setToast(null), []),
  }
}
