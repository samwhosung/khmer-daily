import { useEffect, useMemo, useRef, useState, type SyntheticEvent } from 'react'
import { Link, useLocation, useNavigationType, useSearchParams } from 'react-router'
import { Siren } from 'lucide-react'
import { APP_COURSE } from '../lib/app'
import { stopSequence } from '../lib/audio'
import { useDeck } from '../lib/content'
import { prepareSearch, resultNotes, search } from '../lib/search'
import { useSettings } from '../lib/settings'
import { splitThemes } from '../lib/topics'
import { ScreenTitle } from '../components/AppShell'
import { DeckError } from '../components/DeckError'
import { Browse, ListTitle } from '../components/phrases/Browse'
import { phrasebookMemory as memory } from '../components/phrases/memory'
import { SearchBar } from '../components/phrases/SearchBar'
import { SearchResults } from '../components/phrases/SearchResults'
import { ThemeChips } from '../components/phrases/ThemeChips'
import { useDebounced } from '../components/phrases/useDebounced'
import { useListPlace } from '../components/phrases/useListPlace'
import { useBackCloses } from '../components/ui/useModal'
import { useSheetParam } from '../components/word/useSheetParam'
import { WordSheet } from '../components/word/WordSheet'
import { readView, useGoToView, viewUrl } from '../components/phrases/view'
import { useT } from '../lib/i18n'

/** Scrolling through results, or opening a list, puts the keyboard away. */
function closeKeyboard() {
  if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
}

/** The phrasebook: the search box on top, then what it found, or the lists (Browse). */
export default function Phrases() {
  const { deck } = useDeck()
  const [{ topics }] = useSettings()
  const c = useT('common')
  const t = useT('phrases').list
  const emergency = useT('emergency')
  const [params] = useSearchParams()
  const view = readView(params, deck)
  const { theme } = view
  const home = !theme && !view.show
  const goTo = useGoToView(view)
  const opened = useNavigationType() !== 'POP'
  const [query, setQuery] = useState(() => {
    // A link to a list ("Tricky" in Stats) shows that list, not the search he left in the box. Back, and the
    // Phrases tab, bring the search back.
    if (opened && params.toString()) memory.query = ''
    return memory.query
  })
  // The search box is in use, from the tap on it until Cancel: everything else makes room for results. A search
  // looks through everything, not just what the Tricky filter (or Saved) lists.
  const [searching, setSearching] = useState(query !== '')
  // That moves the list up under his finger: a second tap on the box must not open a phrase or close the keyboard.
  const startedAt = useRef(0)
  const ignoreSecondTap = (e: SyntheticEvent) => {
    // When he tapped, not when a slow phone gets to it.
    if (query || e.timeStamp - startedAt.current > 500) return
    e.preventDefault()
    e.stopPropagation()
  }
  const leaveSearch = () => {
    setQuery('')
    setSearching(false)
  }
  useBackCloses(searching, leaveSearch)
  const { key } = useLocation()
  // The row on top of the results opened a theme or a heading here. Back from it, he's in his search again.
  const openList = () => {
    memory.searched = { key, query }
    leaveSearch()
  }
  useEffect(() => {
    if (opened || memory.searched?.key !== key) return
    memory.query = memory.searched.query
    memory.searched = null
    setQuery(memory.query)
    setSearching(true)
  }, [key])
  const q = useDebounced(query, 120).trim()
  const found = useMemo(() => (deck && q ? search(deck, q, theme) : null), [deck, q, theme])
  // A found word's sheet is part of the address, so Back closes it, and from a phrase in it returns to it.
  // Kept here: the results come a moment after a reload, the sheet doesn't have to wait for them.
  const [word, openWord, closeWord] = useSheetParam('word')
  const address = viewUrl(view)
  useListPlace(q ? `q:${q}|${theme ?? ''}` : address, !!deck)

  useEffect(() => void (memory.query = query), [query])
  useEffect(() => void (deck && prepareSearch(deck)), [deck])
  // A conversation started from a row stops when he leaves, unless it's to follow its lines on its own page.
  useEffect(
    () => () => {
      if (!window.location.pathname.startsWith('/phrases/')) stopSequence()
    },
    [],
  )
  // The order a phrase page opened from here swipes through.
  useEffect(() => {
    if (found) memory.list = resultNotes(found).map((n) => n.id)
  }, [found])
  // He tapped the box, then a list under it instead of typing.
  useEffect(() => {
    if (memory.query) return
    closeKeyboard()
    setSearching(false)
  }, [address])

  // Everyone's and his topics' first, the others after them.
  const themes = useMemo(() => (deck ? Object.values(splitThemes(deck, topics)).flat() : []), [deck, topics])
  const setTheme = (id: string | null) => goTo({ theme: id, show: view.show === 'saved' ? null : view.show })

  return (
    // AppShell hides the tab bar while data-searching is there.
    <div data-searching={searching || undefined}>
      {searching ? (
        <h1 className="sr-only">{c.nav.phrases}</h1>
      ) : deck && !home ? (
        <ListTitle deck={deck} view={view} />
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-x-3">
          {/* No room for both side by side (big phone text): the button goes below. */}
          <div className="flex-[1_1_8rem]">
            <ScreenTitle sub={deck ? t.sub(deck.notes.length) : ' '}>{c.nav.phrases}</ScreenTitle>
          </div>
          {APP_COURSE === 'km' && (
            <Link to="/emergency" className="mt-6 max-[319px]:mt-2 inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-again-soft px-3.5 text-[14px] font-semibold text-fg">
              <Siren size={18} className="text-again" aria-hidden />
              {emergency.title}
            </Link>
          )}
        </div>
      )}

      <div className="sticky top-0 z-20 -mx-4 bg-bg/95 px-4 pb-3 pt-2 backdrop-blur sm:top-14">
        <SearchBar
          value={query}
          onChange={setQuery}
          active={searching}
          onStart={() => {
            if (!searching) startedAt.current = performance.now()
            setSearching(true)
          }}
          onCancel={leaveSearch}
        />
        {/* On the first page the themes are tiles. */}
        {deck && !searching && !home && !view.group && view.show !== 'saved' && (
          <div className="mt-3">
            <ThemeChips themes={themes} value={theme} onChange={setTheme} />
          </div>
        )}
      </div>

      <DeckError />

      {deck && (
        <div onMouseDownCapture={ignoreSecondTap} onClickCapture={ignoreSecondTap} onTouchMove={found ? closeKeyboard : undefined}>
          {found ? <SearchResults deck={deck} query={q} theme={theme} result={found} onWord={openWord} onList={openList} /> : <Browse deck={deck} view={view} />}
        </div>
      )}
      <WordSheet km={word} onClose={closeWord} />
    </div>
  )
}
