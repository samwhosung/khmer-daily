import { useState } from 'react'
import type { AdminOverview } from '@shared/api'
import { Button } from '../ui/Button'
import { APP_NAMES, Note, Panel, pct, type View } from './bits'
import { CardLabel, courseOfId, type Decks } from './CardLabel'
import { shownCourses } from './Firsts'

const FEW = 8

export function Hardest({ data, view, decks }: { data: AdminOverview; view: View; decks: Decks }) {
  const [all, setAll] = useState(false)
  const lists = shownCourses(view)
    .map((course) => ({ course, cards: data.hardest.filter((h) => courseOfId(h.cardId) === course) }))
    .filter((l) => l.cards.length)
  return (
    <Panel title="Hardest cards (90 days)">
      {!lists.length && <p className="text-[14px] text-muted">Not enough answers yet (a card needs 8).</p>}
      <div className="space-y-5">
        {lists.map(({ course, cards }) => (
          <div key={course}>
            {view === 'both' && <h3 className="mb-1 text-[14px] font-semibold">{APP_NAMES[course]}</h3>}
            <ul className="-my-2 divide-y divide-line">
              {(all ? cards : cards.slice(0, FEW)).map((h) => (
                <li key={h.cardId} className="flex items-start gap-3 py-2 text-[14px]">
                  <div className="line-clamp-2 min-w-0 flex-1">
                    <CardLabel decks={decks} id={h.cardId} />
                  </div>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className="font-semibold">{pct(h.fails, h.answers)}</span> <span className="text-muted">of {h.answers.toLocaleString()}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {lists.some((l) => l.cards.length > FEW) && (
        <Button size="sm" variant="secondary" className="mt-4" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : 'Show 20 each'}
        </Button>
      )}
      {lists.length > 0 && (
        <Note>
          “Not yet” out of all answers. A card is listed from {data.hardestMin[lists[0].course]} answers
          {lists.length > 1 && data.hardestMin.km !== data.hardestMin.en && ` (English Daily: ${data.hardestMin.en})`}
          {lists.some((l) => data.hardestMin[l.course] < 30) && ', few enough that one person’s bad day can put it here'}.
        </Note>
      )}
    </Panel>
  )
}
