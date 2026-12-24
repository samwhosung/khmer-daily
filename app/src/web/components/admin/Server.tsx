import type { AdminOverview } from '@shared/api'
import { deckFile } from '@shared/content'
import { ago, duration } from '../ui/format'
import { bytes, Panel } from './bits'

const DECKS: Record<string, string> = { [deckFile('km')]: 'Khmer Daily', [deckFile('km', 'woman')]: 'Khmer Daily, for a woman', [deckFile('en')]: 'English Daily' }

/** "1223-2fa365e" → "Dec 23 (2fa365e)". Builds from before the date was in them are the code alone. */
export function buildLabel(build: string): string {
  const m = /^(\d\d)(\d\d)-(\w+)$/.exec(build)
  if (!m) return build
  const day = new Date(2026, Number(m[1]) - 1, Number(m[2])).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  return `${day} (${m[3]})`
}

export function Server({ data }: { data: AdminOverview }) {
  const { system, decks } = data
  const builds = Object.entries(data.breakdown.apps).sort((a, b) => b[1] - a[1])
  const all = builds.reduce((n, [, v]) => n + v, 0)
  return (
    <Panel title="Server">
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-[14px]">
        <dt className="text-muted">Phrases</dt>
        <dd>
          {decks.length
            ? decks.map((d) => (
                <div key={d.file}>
                  {DECKS[d.file] ?? d.file}: {d.notes.toLocaleString()} <span className="text-muted">({d.version?.slice(0, 7) ?? '–'})</span>
                </div>
              ))
            : 'none found'}
        </dd>
        <dt className="text-muted">This app</dt>
        <dd>{buildLabel(__APP_BUILD__)}</dd>
        <dt className="text-muted">On phones</dt>
        <dd>
          {builds.length
            ? builds.map(([b, n]) => (
                <div key={b}>
                  {buildLabel(b)}: {Math.round((100 * n) / all)}%{b === __APP_BUILD__ && <span className="text-muted"> · this one</span>}
                </div>
              ))
            : 'no reports in 7 days'}
        </dd>
        <dt className="text-muted">Database</dt>
        <dd>{bytes(system.dbBytes)}</dd>
        <dt className="text-muted">Disk free</dt>
        <dd>
          {bytes(system.diskFreeBytes)} of {bytes(system.diskTotalBytes)}
        </dd>
        <dt className="text-muted">Backups</dt>
        <dd className="break-words">
          {system.backups.length
            ? system.backups.slice(0, 3).map((b) => (
                <div key={b.name}>
                  {b.name} · {bytes(b.bytes)} · {ago(b.mtime)}
                </div>
              ))
            : 'none found'}
        </dd>
        <dt className="text-muted">Process</dt>
        <dd>
          up {duration(system.uptimeSec / 60)} · {bytes(system.rssBytes)} memory · Node {system.node}
        </dd>
      </dl>
    </Panel>
  )
}
