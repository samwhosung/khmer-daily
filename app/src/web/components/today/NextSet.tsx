import { useEffect, useMemo } from 'react'
import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { courseOf } from '@shared/content'
import { useTopics } from '../../lib/content'
import { daysIn } from '../../lib/day'
import { useT } from '../../lib/i18n'
import { usePlayData } from '../../lib/play/data'
import { nextSet, offeredOn, packProgress } from '../../lib/play/packs'
import { lately, remember } from '../../lib/play/round'
import { useStudyData } from '../../lib/scheduler'
import { PackPicture } from '../play/PackPicture'

/** A set for his life ("Meeting the relatives · 22 phrases"), one tap away, another one each day. The tile "Heading out" below has them all. */
export function NextSet() {
  const data = usePlayData()
  const topics = useTopics(data?.deck ?? null)
  const t = useT('days')
  const { met: started } = useT('play').packs
  const study = useStudyData()
  const day = useMemo(() => study && daysIn(study.log.events, study.settings, courseOf(study.deck), study.now), [study])
  const pack = useMemo(() => (data && day !== null ? nextSet(data.deck, topics, data.met, lately('packs'), day, lately('today')) : undefined), [data, topics, day])
  useEffect(() => void (pack && day !== null && remember('today', offeredOn(day, pack))), [pack, day])
  if (!data || !pack) return null
  const { met, total } = packProgress(data.deck, pack, data.met)
  return (
    <Link
      to={`/packs/${pack.id}`}
      className="mt-3 flex min-h-16 items-center gap-3 rounded-card border border-line bg-surface py-1.5 pl-3 pr-3 transition-colors hover:bg-surface-2 active:bg-surface-2"
    >
      <PackPicture pack={pack} className="size-12 text-[30px]" />
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold leading-tight">{pack.title}</span>{' '}
        <span className="mt-0.5 block text-[14px] leading-tight text-muted">{met ? started(met, total) : t.phrases(total)}</span>
      </span>
      <ChevronRight size={20} aria-hidden className="shrink-0 text-muted" />
    </Link>
  )
}
