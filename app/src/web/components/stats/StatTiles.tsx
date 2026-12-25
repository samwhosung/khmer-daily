import type { ReactNode } from 'react'
import { useT } from '../../lib/i18n'
import type { Stats } from '../../lib/scheduler'
import { cn } from '../../lib/cn'
import { duration } from '../ui/format'
import { DotLine } from '../WorkLine'

/** `long`: hours and minutes, which have to stay on one line in half a small phone. */
function Tile({ emoji, value, long, label }: { emoji: string; value: string; long?: boolean; label: ReactNode }) {
  return (
    <div className="rounded-card border border-line bg-surface px-4 py-3.5">
      <div className="flex items-center gap-1.5">
        <span aria-hidden className="text-[18px] leading-none">
          {emoji}
        </span>
        <span className={cn('font-bold tracking-tight whitespace-nowrap', long ? 'text-[19px] leading-[30px] khmer:text-[16px]' : 'text-[24px] leading-tight')}>{value}</span>
      </div>
      <div className="mt-0.5 text-[13px] text-muted">{label}</div>
    </div>
  )
}

/** Only those with something to say: no one-day streak, and no best one while it's the one going on. */
export function StatTiles({ stats: { streak, totalMinutes, retention30 } }: { stats: Stats }) {
  const t = useT('stats').tiles
  return (
    // An odd one out gets the whole row.
    <div className="grid grid-cols-2 gap-3 max-[259px]:grid-cols-1 [&>:last-child:nth-child(odd)]:col-span-full">
      {/* From ten hours on, the minutes say nothing more. */}
      <Tile emoji="⏱️" value={duration(totalMinutes < 600 ? totalMinutes : Math.floor(totalMinutes / 60) * 60)} long={totalMinutes > 60 && totalMinutes < 600} label={t.time} />
      {streak.current > 1 && <Tile emoji="🔥" value={t.days(streak.current)} label={<DotLine parts={streak.dayOff ? [t.streak, t.dayOff] : [t.streak]} />} />}
      {streak.longest > Math.max(1, streak.current) && <Tile emoji="🏆" value={t.days(streak.longest)} label={t.best} />}
      {retention30 !== null && <Tile emoji="🧠" value={`${retention30}%`} label={t.remembered} />}
    </div>
  )
}
