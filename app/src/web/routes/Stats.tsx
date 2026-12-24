import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useDeck } from '../lib/content'
import { useT } from '../lib/i18n'
import { countByTheme, useKnowledge, useProgress } from '../lib/knowledge'
import { useStats } from '../lib/scheduler'
import { ScreenTitle } from '../components/AppShell'
import { DeckError } from '../components/DeckError'
import { DailyBars, type Measure } from '../components/stats/DailyBars'
import { Heatmap, HEATMAP_WEEKS } from '../components/stats/Heatmap'
import { StatTiles } from '../components/stats/StatTiles'
import { ThemeProgress } from '../components/stats/ThemeProgress'
import { YourPhrases } from '../components/stats/YourPhrases'
import { Card, SectionTitle } from '../components/ui/Card'
import { Segmented } from '../components/ui/Segmented'
import { useScrollToTop } from '../components/ui/useScrollToTop'

/** Before this many days of practice a calendar of eighteen weeks is a wall of empty squares. */
const DAYS_TO_SHOW = 3

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <SectionTitle action={action}>{title}</SectionTitle>
      <Card className="p-4">{children}</Card>
    </section>
  )
}

export default function Stats() {
  useScrollToTop()
  const { stats } = useStats(HEATMAP_WEEKS * 7)
  const { deck } = useDeck()
  const [measure, setMeasure] = useState<Measure>('phrases')
  const c = useT('common')
  const t = useT('stats')
  const n = useT('counts')
  const progress = useProgress()
  const knowledge = useKnowledge()
  const themes = useMemo(() => (deck ? countByTheme(deck, knowledge) : new Map()), [deck, knowledge])

  if (!stats || !deck || !progress) {
    return (
      <>
        <ScreenTitle>{c.nav.stats}</ScreenTitle>
        <DeckError>
          <div aria-busy className="animate-pulse">
            <div className="grid grid-cols-2 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-[84px] rounded-card bg-surface-2" />
              ))}
            </div>
            <div className="mt-8 h-56 rounded-card bg-surface-2" />
          </div>
        </DeckError>
      </>
    )
  }

  const practiced = stats.daysPracticed > 0

  return (
    <div className="animate-rise">
      <ScreenTitle sub={practiced ? undefined : t.subEmpty}>{c.nav.stats}</ScreenTitle>

      {practiced ? (
        <>
          <StatTiles stats={stats} />
          {stats.daysPracticed < DAYS_TO_SHOW ? (
            <p className="mt-4 px-1 text-[15px] text-muted">{n.soon}</p>
          ) : (
            <>
              <Panel title={t.calendar}>
                <Heatmap days={stats.byDay} />
              </Panel>
              <Panel
                title={t.last30}
                action={
                  <Segmented
                    label={t.measure}
                    value={measure}
                    onChange={setMeasure}
                    className="-mb-1"
                    options={[
                      { value: 'phrases', label: t.phrases },
                      { value: 'minutes', label: t.minutes },
                    ]}
                  />
                }
              >
                <DailyBars days={stats.byDay.slice(-30)} measure={measure} />
              </Panel>
            </>
          )}
          {(progress.started > 0 || stats.situations > 0) && (
            <Panel title={n.yourPhrases}>
              <YourPhrases progress={progress} />
              {stats.situations > 0 && <p className="mt-4 text-[14px] text-muted">{t.situations(stats.situations)}</p>}
            </Panel>
          )}
          {progress.started > 0 && (
            <Panel title={t.byTheme}>
              <ThemeProgress themes={deck.themes} progress={themes} />
            </Panel>
          )}
        </>
      ) : (
        <Card className="flex flex-col items-center px-6 py-10 text-center">
          <div aria-hidden className="text-[44px] leading-none">
            🌱
          </div>
          <p className="mt-4 text-[17px] font-semibold">{t.empty.title}</p>
          <p className="mt-1 max-w-xs text-[15px] text-muted">{t.empty.body}</p>
          <Link to="/study" className="mt-5 inline-flex h-11 items-center rounded-full bg-accent px-5 text-[15px] font-semibold text-accent-fg">
            {t.empty.start}
          </Link>
        </Card>
      )}
    </div>
  )
}
