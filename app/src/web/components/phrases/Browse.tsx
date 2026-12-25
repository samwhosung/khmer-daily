import { useEffect, useMemo, useRef } from 'react'
import { Link, useLocation } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { isDialogue, type Deck, type Note } from '@shared/content'
import { getNote, studyOrder } from '../../lib/content'
import { useCourse } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { countKnown, useKnowledge } from '../../lib/knowledge'
import { useRecent } from '../../lib/recent'
import { useSaved } from '../../lib/saved'
import { ScreenTitle } from '../AppShell'
import { useTapGuard } from '../ui/ActionBar'
import { IconButton } from '../ui/IconButton'
import { EMERGENCY, EmergencyNumbers } from './EmergencyNumbers'
import { byTheme, themeSections } from './groups'
import { LearnNext } from './LearnNext'
import { phrasebookMemory as memory } from './memory'
import { NUMBERS, NumberDrillLink } from './NumberDrillLink'
import { PhraseList } from './PhraseList'
import { PhraseStrip } from './PhraseStrip'
import { PrintLink } from './PrintLink'
import { SetsRow } from './SetsRow'
import { ShowChips } from './ShowChips'
import { ThemeTiles } from './ThemeTiles'
import { FROM_HOME, useGoToView, viewUrl, type View } from './view'

/** The heading of a theme or a filtered list, with the way back to the first page. (The first page has its own, in the route.) */
export function ListTitle({ deck, view }: { deck: Deck; view: View }) {
  const t = useT('phrases')
  const goTo = useGoToView(view)
  const knowledge = useKnowledge()
  const saved = useSaved()
  const theme = deck.themes.find((x) => x.id === view.theme)
  const notes = theme ? deck.notes.filter((n) => n.theme === theme.id && (!view.group || n.group === view.group)) : view.show === 'saved' ? notesOf(deck, saved) : []
  // Where the list still holds phrases he hasn't met: a theme (all of it, or its new ones) and Saved.
  const learn = theme ? !view.show || view.show === 'new' : view.show === 'saved'
  // A phrase's Back is in the same corner: its second tap mustn't leave the theme too.
  const tap = useTapGuard(useLocation().key)
  const met = countKnown(notes, knowledge).started
  return (
    <div className="-ml-2.5 flex items-start gap-1">
      <IconButton
        label={t.page.backToPhrases}
        className="mt-[22px]"
        {...tap(() => goTo({}))}
      >
        <ArrowLeft size={22} />
      </IconButton>
      {/* With big phone text "Emergencies" is wider than a small phone leaves: it breaks instead of running under the printer. */}
      <div className="min-w-0 flex-1 break-words">
        <ScreenTitle
          sub={
            (theme || learn) && (
              <span className="flex flex-wrap items-center justify-between gap-x-3 max-[319px]:gap-y-3">
                {theme && <span>{t.list.met(met, notes.length, notes.every(isDialogue))}</span>}
                {learn && <LearnNext notes={notes} />}
              </span>
            )
          }
        >
          {theme ? (view.group ?? theme.label) : view.show && t.show[view.show]}
        </ScreenTitle>
      </div>
      {theme && <PrintLink theme={theme.id} group={view.group} notes={notes} />}
    </div>
  )
}

/** The phrasebook when he isn't searching: first Saved, Recent and the themes; then a theme or a filter as a list. */
export function Browse({ deck, view }: { deck: Deck; view: View }) {
  const goTo = useGoToView(view)
  const home = !view.theme && !view.show
  const knowledge = useKnowledge()
  // Inside a theme the filters are about that theme.
  const progress = useMemo(() => countKnown(view.theme ? deck.notes.filter((n) => n.theme === view.theme) : deck.notes, knowledge), [deck, view.theme, knowledge])
  return (
    <>
      {view.show !== 'saved' && !view.group && <ShowChips progress={progress} value={view.show} onChange={(show) => goTo({ ...view, show })} />}
      {home ? <Home deck={deck} /> : <NoteLists key={viewUrl(view)} deck={deck} view={view} />}
    </>
  )
}

const notesOf = (deck: Deck, ids: string[]) => ids.flatMap((id) => getNote(deck, id) ?? [])

function Home({ deck }: { deck: Deck }) {
  const t = useT('phrases').list
  const saved = notesOf(deck, useSaved())
  const recent = notesOf(deck, useRecent())
  const knowledge = useKnowledge()
  return (
    <>
      <PhraseStrip
        title={t.saved}
        notes={saved}
        action={
          <Link to={viewUrl({ show: 'saved' })} state={FROM_HOME} className="-my-2.5 inline-flex min-h-11 items-center px-1 text-[14px] font-semibold text-accent">
            {t.seeAll}
          </Link>
        }
      />
      <PhraseStrip title={t.recent} notes={recent} />
      <SetsRow deck={deck} />
      <h2 className="mb-1.5 mt-4 px-1 text-[15px] font-semibold">{t.themesTitle}</h2>
      <ThemeTiles deck={deck} knowledge={knowledge} />
    </>
  )
}

/** The same array as last time while it holds the same notes: the list keeps its place when the clock ticks. */
function useStable(notes: Note[]): Note[] {
  const last = useRef(notes)
  if (last.current !== notes && (last.current.length !== notes.length || last.current.some((n, i) => n !== notes[i]))) last.current = notes
  return last.current
}

function NoteLists({ deck, view: { theme, group, show } }: { deck: Deck; view: View }) {
  const t = useT('phrases')
  const course = useCourse()
  const knowledge = useKnowledge()
  const saved = useSaved()
  const notes = useStable(
    useMemo(() => {
      const all = notesOf(deck, show === 'saved' ? saved : studyOrder(deck)).filter((n) => (!theme || n.theme === theme) && (!group || n.group === group))
      if (!show || show === 'saved') return all
      return all.filter((n) => (show === 'started' ? (knowledge?.get(n.id) ?? 'new') !== 'new' : knowledge?.get(n.id) === show))
    }, [deck, theme, group, show, saved, knowledge]),
  )
  const sections = useMemo(
    () =>
      group
        ? [{ label: null, notes }]
        : theme
          ? themeSections(notes, deck.themes.find((x) => x.id === theme), course, t.groups)
          : show === 'saved'
            ? [{ label: null, notes }]
            : byTheme(notes, deck),
    [notes, deck, theme, group, show, course, t],
  )
  const listed = useMemo(() => sections.flatMap((s) => s.notes), [sections])
  // The order a phrase page opened from here swipes through.
  useEffect(() => void (memory.list = listed.map((n) => n.id)), [listed])

  if (!notes.length)
    return (
      <p className="mx-auto max-w-sm px-6 py-14 text-center text-[16px] text-balance text-muted">
        {show === 'tricky' ? t.show.noTricky : show === 'known' ? t.show.noKnown : t.show.none}
      </p>
    )
  return (
    <>
      {theme === EMERGENCY && !show && <EmergencyNumbers deck={deck} />}
      {theme === NUMBERS && !group && !show && <NumberDrillLink deck={deck} />}
      <PhraseList notes={listed} sections={sections} jump={!!theme && !group} />
    </>
  )
}
