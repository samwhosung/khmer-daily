import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { dialogueAudio, isDialogue, noteAudio, phrasebookSide, type Note } from '@shared/content'
import { dialogueKey } from '../../lib/audio'
import { useFace } from '../../lib/course'
import { useT, type Strings } from '../../lib/i18n'
import { useKnowledge, waitingIn, type Knowledge } from '../../lib/knowledge'
import { useStudyData } from '../../lib/scheduler'
import { Art } from '../Art'
import { PlayButton, SequencePlayButton } from '../ui/PlayButton'
import { useSheetParam } from '../word/useSheetParam'
import { lookAlikes, whoseLine, type Section } from './groups'
import { HeadingChips } from './HeadingChips'
import { KnowledgeDot } from './KnowledgeDot'
import { FROM_LIST, PAGE, phrasebookMemory } from './memory'
import { RowMenu } from './RowMenu'
import { ShowThem } from './ShowThem'
import { useLongPress } from './useLongPress'

interface RowProps {
  note: Note
  meaning: string
  /** `lang` of the phrase, where it differs from the interface. */
  lang?: string
  /** The line that tells it from another row with the same meaning. */
  cue?: string
  knowledge?: Knowledge
  /** Whose line it is, when it isn't both's. */
  whose: ReturnType<typeof whoseLine>
  /** What he could say to it, where the row is there to be answered (a set's page). */
  answer?: string
  /** Lined up: one of his next new phrases. */
  next?: boolean
  t: Strings<'phrases'>
  onHold: (note: Note) => void
}

const PhraseRow = memo(function PhraseRow({ note, meaning, lang, cue, knowledge, whose, answer, next, t, onHold }: RowProps) {
  const hold = useLongPress(() => onHold(note))
  const { next: nextLabel } = useT('days')
  const { youCouldSay } = useT('study').faces
  const dialogue = isDialogue(note)
  return (
    <li data-note-id={note.id} className="flex items-center gap-2 border-b border-line">
      <Link
        to={`/phrases/${note.id}`}
        state={FROM_LIST}
        {...hold}
        className="-ml-2 flex min-w-0 flex-1 select-none items-center gap-3 rounded-xl px-2 py-3 transition-colors [-webkit-touch-callout:none] hover:bg-surface-2"
      >
        {/* With very big phone text the phrase needs its room: "shouldn't" didn't fit beside it. */}
        <Art noteId={note.id} className="size-11 max-[259px]:hidden" />
        <div className="min-w-0 flex-1">
          {dialogue ? (
            <>
              <div className="text-[17px] font-semibold leading-snug">
                <span aria-hidden>🎧</span> {meaning}
              </div>
              <div lang={lang} data-roman className="mt-0.5 truncate text-[15px] leading-snug text-accent">
                {note.lines[0].r} …
              </div>
            </>
          ) : (
            <>
              <div lang={lang} data-roman className="text-[17px] font-semibold leading-snug text-accent">
                {note.r}
              </div>
              <div className="mt-0.5 text-[15px] leading-snug">
                {/* The gap is on this side, so that a tag on its own line starts at the left. */}
                <span className="mr-1 khmer:text-[16px]">{meaning}</span>{' '}
                {(whose || cue) && (
                  <span className="text-[13px] text-muted">
                    {whose && <span className="whitespace-nowrap">{t.list[whose]}</span>}
                    {whose && cue && ' · '}
                    {cue}
                  </span>
                )}
              </div>
              {answer && (
                <div className="mt-1 text-[14px] leading-snug text-muted">
                  {youCouldSay}: <span lang={lang} data-roman>{answer}</span>
                </div>
              )}
            </>
          )}
        </div>
        {next ? (
          <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[13px] font-semibold text-accent">{nextLabel}</span>
        ) : (
          knowledge && (
            <>
              <KnowledgeDot knowledge={knowledge} />
              <span className="sr-only">{t.show[knowledge === 'learning' ? 'started' : knowledge]}</span>
            </>
          )
        )}
      </Link>
      {dialogue ? (
        <SequencePlayButton files={dialogueAudio(note)} seqKey={dialogueKey(note)} variant="soft" label={t.list.playConversation(meaning)} />
      ) : (
        <PlayButton src={noteAudio(note, phrasebookSide(note)).audio} variant="soft" label={t.list.play(note.r)} />
      )}
    </li>
  )
})

const partId = (i: number) => `part-${i}`

/**
 * Rows are mounted in pages as he scrolls (an IntersectionObserver on a
 * sentinel), so a 1,600-note deck costs ~60 rows up front and filtering stays
 * instant. Rows are memoised, so growing the list only renders the new page.
 * `sections` cuts the same notes up under sticky headings; `jump` puts a row of them on top, to go straight to one. Holding a row opens its menu.
 * `hears`: which lines are said to him here, in a set for one occasion; only those are marked then, and show an answer of his.
 * `topics`: his, in a search, where lines of the others need to say whose they are.
 */
export function PhraseList({ notes, sections, jump, hears, topics }: { notes: Note[]; sections?: Section[]; jump?: boolean; hears?: (n: Note) => boolean; topics?: readonly string[] }) {
  const { face, targetLang } = useFace()
  const t = useT('phrases')
  const knowledge = useKnowledge()
  const states = useStudyData()?.states
  const next = useMemo(() => new Set(states && waitingIn(notes, states)), [notes, states])
  // Back from swiping through phrases: the one he ended on needs its row mounted.
  const [count, setCount] = useState(() => {
    const at = phrasebookMemory.focusId ? notes.findIndex((n) => n.id === phrasebookMemory.focusId) : -1
    return at < 0 ? phrasebookMemory.count : Math.max(phrasebookMemory.count, at + PAGE / 2)
  })
  const [shown, setShown] = useState(notes)
  const [held, setHeld] = useState<Note | null>(null)
  const sentinel = useRef<HTMLDivElement>(null)

  // A new result set starts again from one page.
  if (shown !== notes) {
    setShown(notes)
    setCount(PAGE)
  }

  useEffect(() => {
    phrasebookMemory.count = count
  }, [count])

  // Re-observing after each page fires the callback again if the sentinel is still in range.
  useEffect(() => {
    const el = sentinel.current
    if (!el || count >= notes.length) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setCount((c) => c + PAGE), { rootMargin: '0px 0px 1200px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [count, notes.length])

  // To a heading further down: its rows and all before it are drawn first.
  const [target, setTarget] = useState<{ at: number } | null>(null)
  const jumpTo = (at: number) => {
    const upTo = (sections ?? []).slice(0, at + 1).reduce((n, s) => n + s.notes.length, 0)
    setCount((c) => Math.max(c, upTo + PAGE / 2))
    setTarget({ at })
  }
  useLayoutEffect(() => {
    const part = target && document.getElementById(partId(target.at))
    part?.scrollIntoView({ block: 'start', behavior: 'instant' })
    part?.querySelector('h2')?.focus({ preventScroll: true })
  }, [target])

  // Over the whole list, so a row doesn't change when the next page mounts.
  const cues = useMemo(() => lookAlikes(notes, (n) => face(n).meaning, topics), [notes, topics])
  const closeMenu = useCallback(() => setHeld(null), [])
  // "Show someone" from the menu is in the address, so the phone's Back closes it and he stays in this list.
  const [bigId, showBig, closeBig] = useSheetParam('big')
  const big = bigId && notes.find((n) => n.id === bigId)

  let left = count
  return (
    <>
      {jump && sections && <HeadingChips sections={sections} onJump={jumpTo} />}
      {(sections ?? [{ label: null, notes }]).map((s, i) => {
        const page = s.notes.slice(0, Math.max(0, left))
        left -= s.notes.length
        if (!page.length) return null
        const rows = (
          <ul>
            {page.map((n) => {
              const heard = !isDialogue(n) && !!hears?.(n)
              return <PhraseRow
                key={n.id}
                note={n}
                meaning={face(n).meaning}
                lang={targetLang}
                cue={cues.get(n.id)}
                knowledge={knowledge?.get(n.id)}
                whose={!hears ? whoseLine(n) : heard ? 'youHear' : null}
                answer={heard && n.reply?.by !== 'them' ? n.reply?.r : undefined}
                next={next.has(n.id)}
                t={t}
                onHold={setHeld}
              />
            })}
          </ul>
        )
        if (!s.label) return <Fragment key="">{rows}</Fragment>
        return (
          <section key={s.label} id={partId(i)} aria-label={s.label} className="scroll-mt-[115px] sm:scroll-mt-[171px]">
            {/* Sticks right under the search box and the theme chips (routes/Phrases.tsx). */}
            <h2 tabIndex={-1} className="sticky top-[115px] z-10 -mx-4 bg-bg px-4 pb-1.5 pt-4 outline-none text-[13px] font-semibold text-muted sm:top-[171px]">{s.label}</h2>
            {rows}
          </section>
        )
      })}
      <div ref={sentinel} aria-hidden />
      <RowMenu note={held} onClose={closeMenu} onShow={(n) => showBig(n.id)} />
      {big && <ShowThem note={big} onClose={closeBig} />}
    </>
  )
}
