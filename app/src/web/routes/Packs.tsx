import { Link } from 'react-router'
import type { Pack } from '@shared/content'
import { useListPlace } from '../components/phrases/useListPlace'
import { PackPicture } from '../components/play/PackPicture'
import { PlayGate } from '../components/play/PlayGate'
import { MoreTopics } from '../components/topics/MoreTopics'
import { BackScreen } from '../components/ui/BackScreen'
import { useT } from '../lib/i18n'
import type { PlayData } from '../lib/play/data'
import { packProgress } from '../lib/play/packs'
import { useSettings } from '../lib/settings'
import { splitPacks } from '../lib/topics'

/** Heading out: small sets of phrases for one occasion. */
export default function Packs() {
  return (
    <PlayGate game="packs" live>
      {(d) => <List {...d} />}
    </PlayGate>
  )
}

function List({ deck, met }: PlayData) {
  const [{ topics }] = useSettings()
  useListPlace('packs', true, { tab: false })
  const { mine, more } = splitPacks(deck, topics)
  const tiles = (packs: Pack[]) => (
    <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {packs.map((p) => (
        <Tile key={p.id} pack={p} {...packProgress(deck, p, met)} />
      ))}
    </ul>
  )
  return (
    <BackScreen title={useT('play').packs.where} back="/" backLabel={useT('common').back}>
      <div className="pb-8 pt-4">
        {tiles(mine)}
        {more.length > 0 && <MoreTopics list="packs" names={more.map((p) => p.title)}>{tiles(more)}</MoreTopics>}
      </div>
    </BackScreen>
  )
}

function Tile({ pack, met, total }: { pack: Pack; met: number; total: number }) {
  const t = useT('play').packs
  return (
    <li>
      <Link
        to={`/packs/${pack.id}`}
        className="flex h-full flex-col items-center rounded-card border border-line bg-surface px-2 max-[219px]:px-0.5 pb-3 pt-2 text-center transition-colors hover:bg-surface-2 active:bg-surface-2"
      >
        <PackPicture pack={pack} className="aspect-square w-24 max-w-full" />
        <span className="mt-1 text-[15px] font-semibold leading-tight text-balance">{pack.title}</span>
        <span className="mt-0.5 text-[13px] leading-tight text-muted tabular-nums">{t.met(met, total)}</span>
      </Link>
    </li>
  )
}
