import { useMemo } from 'react'
import { Link } from 'react-router'
import { courseOf, type Deck, type Theme } from '@shared/content'
import { useArt, useClearDrawings } from '../../lib/art'
import { cn } from '../../lib/cn'
import { useCourse } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { getNote, notesInOrder } from '../../lib/content'
import { countByTheme, type Knowledge } from '../../lib/knowledge'
import { useSettings } from '../../lib/settings'
import { splitThemes } from '../../lib/topics'
import { Art } from '../Art'
import { MoreTopics } from '../topics/MoreTopics'
import { THEME_ART } from './groups'
import { FROM_HOME, viewUrl } from './view'

function Tile({ theme, art, met, total }: { theme: Theme; art: string; met: number; total: number }) {
  const t = useT('phrases').list
  const course = useCourse()
  const { svg } = useArt(art)
  return (
    <li>
      <Link
        to={viewUrl({ theme: theme.id })}
        state={FROM_HOME}
        className="flex h-full min-h-20 flex-wrap content-center items-center gap-x-2.5 gap-y-1 max-[399px]:gap-x-1 rounded-card border border-line bg-surface p-2.5 max-[399px]:px-2 transition-colors hover:bg-surface-2"
      >
        {svg ? (
          <Art noteId={art} className="size-12 max-[399px]:size-10 max-[359px]:size-8" />
        ) : (
          // Until its drawing is here, the emoji keeps the drawing's room.
          <span aria-hidden className={cn('flex h-12 shrink-0 items-center justify-center text-[30px]', art ? 'w-12 max-[399px]:w-10 max-[359px]:w-8' : 'w-9 max-[359px]:w-8')}>
            {theme.emoji}
          </span>
        )}
        {/* With big letters in Facebook's browser a word can be too long to stand beside the drawing: then it goes below, in one piece. */}
        <span className="max-w-full flex-1">
          {/* Up to 399 px (iPhones) there is just room for "Conversations". Khmer isn't readable that small, and can wrap. */}
          <span className={cn('block text-balance break-words text-[15px] font-semibold leading-tight max-[399px]:text-[14px] max-[399px]:tracking-tight', course === 'en' ? 'max-[359px]:text-[13px]' : 'max-[359px]:text-[12.5px]')}>{theme.label}</span>
          <span className="mt-0.5 block text-[13px] leading-tight text-muted">{t.met(met, total, theme.id === 'talk')}</span>
        </span>
      </Link>
    </li>
  )
}

/** Every theme as a picture, two in a row. Those of topics he didn't pick are behind "More topics". */
export function ThemeTiles({ deck, knowledge }: { deck: Deck; knowledge: ReadonlyMap<string, Knowledge> | null }) {
  const clear = useClearDrawings()
  /** Picked by hand, else a theme's first drawing that can be read without words. */
  const art = useMemo(() => {
    const m = new Map<string, string>()
    if (clear) for (const n of notesInOrder(deck)) if (!m.has(n.theme) && clear.has(n.id)) m.set(n.theme, n.id)
    for (const [theme, id] of Object.entries(THEME_ART[courseOf(deck)])) if (getNote(deck, id)) m.set(theme, id)
    return m
  }, [deck, clear])
  const counts = useMemo(() => countByTheme(deck, knowledge), [deck, knowledge])
  const [{ topics }] = useSettings()
  const { mine, more } = splitThemes(deck, topics)
  const tiles = (themes: Theme[]) => (
    <ul className="grid grid-cols-2 gap-2.5 max-[319px]:grid-cols-1 sm:grid-cols-3">
      {themes.map((theme) => {
        const c = counts.get(theme.id)!
        return c.total > 0 && <Tile key={theme.id} theme={theme} art={art.get(theme.id) ?? ''} met={c.started} total={c.total} />
      })}
    </ul>
  )
  return (
    <>
      {tiles(mine)}
      {more.length > 0 && <MoreTopics list="themes" names={more.map((x) => x.label)}>{tiles(more)}</MoreTopics>}
    </>
  )
}
