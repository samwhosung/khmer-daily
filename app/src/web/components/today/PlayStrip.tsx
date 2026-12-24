import { useMemo } from 'react'
import { Link } from 'react-router'
import { courseOf, type Course } from '@shared/content'
import { SOUNDS_ON } from '../../lib/app'
import { useDrawings } from '../../lib/art'
import { drillSets } from '../../lib/drill'
import { useT, type Strings } from '../../lib/i18n'
import { isReady, usePlayData, type PlayData } from '../../lib/play/data'
import { Art } from '../Art'

interface Tile {
  key: Exclude<keyof Strings<'play'>['strip'], 'label'>
  to: string
  /** The phrase whose drawing stands for it, picked to be read at 44 px: Khmer Daily's, then English Daily's. */
  art: [km: string, en: string]
  /** Where that isn't drawn, or not loaded yet. */
  emoji: string
  ready: (d: PlayData) => boolean
}

const PACKS: Tile = { key: 'packs', to: '/packs', art: ['on-my-way', 'en-phone-on-my-way'], emoji: '🛵', ready: isReady.packs }
const NUMBERS: Tile = { key: 'prices', to: '/drill/prices', art: ['price-5000', 'en-bar-owe'], emoji: '🔢', ready: isReady.prices }
const GAMES: Tile[] = [
  { key: 'sounds', to: '/sounds', art: ['sing-a-song', 'en-bar-another-song'], emoji: '👄', ready: (d) => SOUNDS_ON && !!d.deck.sounds?.length },
  { key: 'pictures', to: '/play/pictures', art: ['take-our-photo', 'en-take-photo'], emoji: '🖼️', ready: isReady.pictures },
  { key: 'part', to: '/play/part', art: ['sitting-chatting', 'en-lets-talk'], emoji: '🎭', ready: isReady.part },
  { key: 'comebacks', to: '/play/comebacks', art: ['so-naughty', 'en-hows-it-going'], emoji: '💬', ready: isReady.comebacks },
]
const MIX: Tile = { key: 'mix', to: '/play/mix', art: ['ill-take-both', 'en-bar-two-for-one'], emoji: '🧩', ready: isReady.mix }

/**
 * In the order in which they open for a newcomer, so that a new one comes at the end and the others stay where they are
 * (counted in the built decks). In English Daily the numbers are there from the second day on.
 */
const TILES: Record<Course, Tile[]> = { km: [PACKS, ...GAMES, NUMBERS, MIX], en: [PACKS, NUMBERS, ...GAMES, MIX] }

/**
 * The optional practice under the day's main card, as one row of tiles that scrolls sideways: the
 * games that have enough for a round, the number drill and Sounds. On a phone four and a half fit, so
 * the cut-off one shows there's more.
 */
export function PlayStrip() {
  const data = usePlayData()
  const t = useT('play').strip
  const tiles = useMemo(() => (data ? TILES[courseOf(data.deck)].filter((x) => x.ready(data)) : []), [data])
  if (!data || !tiles.length) return null
  // Where there's more than prices to practice, the tile says so.
  const label = (key: Tile['key']) => t[key === 'prices' && drillSets(data.deck).length > 1 ? 'numbers' : key]
  return (
    <nav aria-label={t.label} className="-mx-4 mt-2">
      <h2 className="px-4 pb-0.5 pt-1 text-[13px] font-semibold text-muted">{t.label}</h2>
      {/* Only the tiles scroll: the heading stays. */}
      <div className="overflow-x-auto px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <ul className="flex w-max">
          {tiles.map((x) => (
            <li key={x.key} className="min-w-[clamp(76px,(100vw_-_12px)/4.5,92px)]">
              <Link to={x.to} className="flex flex-col items-center gap-1 rounded-card px-1 py-2 text-center transition-colors hover:bg-surface-2 active:bg-surface-2">
                <Picture art={x.art} emoji={x.emoji} />
                <span className="whitespace-nowrap text-[13px] font-medium leading-tight">{label(x.key)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}

function Picture({ art, emoji }: { art: string[]; emoji: string }) {
  const svg = useDrawings()
  const drawn = art.find((id) => svg[id])
  if (drawn) return <Art noteId={drawn} className="size-11" />
  return (
    <span aria-hidden className="flex size-11 items-center justify-center text-[30px] leading-none">
      {emoji}
    </span>
  )
}
