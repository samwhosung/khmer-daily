import { Play, Volume2 } from 'lucide-react'
import { ownWord } from '@shared/content'
import { useAudio } from '../../lib/audio'
import { cn } from '../../lib/cn'
import { useDeck } from '../../lib/content'
import { useT } from '../../lib/i18n'
import { useSettings } from '../../lib/settings'

/** The seven words that cover nearly everyone he'll meet. Course content, like the sound guide beside it; `km` keys the lexicon. */
const PEOPLE: { km: string; r: string; who: string }[] = [
  { km: 'បង', r: 'bong', who: 'a bit older, or you’re not sure' },
  { km: 'អូន', r: 'oun', who: 'younger than you' },
  { km: 'មីង', r: 'ming', who: 'a woman your mom’s age' },
  { km: 'ពូ', r: 'pu', who: 'a man your dad’s age' },
  { km: 'អ៊ំ', r: 'om', who: 'anyone older than your parents' },
  { km: 'យាយ', r: 'yeay', who: 'a woman your grandma’s age' },
  { km: 'តា', r: 'taa', who: 'a man your grandpa’s age' },
]

function Person({ r, who, audio }: { r: string; who: string; audio?: string }) {
  const { playing, play } = useAudio(audio ?? '')
  const { hear } = useT('people').calling
  const body = (
    <>
      <span className="w-12 shrink-0 text-[17px] font-bold tracking-tight text-accent">{r}</span>
      <span className="min-w-0 flex-1 text-[15px] leading-snug text-muted">{who}</span>
      {audio && (
        <span aria-hidden className={cn('flex size-6 shrink-0 items-center justify-center rounded-full', playing ? 'bg-accent text-accent-fg' : 'bg-surface-2 text-muted')}>
          {playing ? <Volume2 size={13} /> : <Play size={11} fill="currentColor" className="translate-x-[8%]" />}
        </span>
      )}
    </>
  )
  const row = 'flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left short:min-h-10 tiny:min-h-9'
  return (
    <li>
      {audio ? (
        <button type="button" onClick={() => void play()} aria-label={`${hear(r)}: ${who}`} className={cn(row, 'transition-colors hover:bg-surface-2 active:bg-surface-2')}>
          {body}
        </button>
      ) : (
        <div className={row}>{body}</div>
      )}
    </li>
  )
}

/** "What people call each other": bong, oun and the rest, tapped to hear. */
export function CallingPanel() {
  const { deck } = useDeck()
  const t = useT('people').calling
  const [{ learner }] = useSettings()
  return (
    <div className="flex flex-col">
      <p className="mb-2 text-[15px] leading-relaxed text-muted short:leading-snug">{t.body(learner === 'woman')}</p>
      <ul className="-mx-2">
        {PEOPLE.map((p) => (
          <Person key={p.km} r={deck?.lexicon[p.km]?.r ?? p.r} who={p.who} audio={deck ? ownWord(deck, deck.lexicon[p.km]) : undefined} />
        ))}
      </ul>
      <p className="mt-3 flex items-start gap-3 rounded-2xl bg-accent-soft px-4 py-3 text-[14px] leading-snug short:mt-2 short:py-2.5">
        <span aria-hidden>❤️</span>
        {t.couples}
      </p>
    </div>
  )
}
