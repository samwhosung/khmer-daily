import type { Theme } from '@shared/content'
import { useT } from '../../lib/i18n'
import type { Progress } from '../../lib/knowledge'

/** One meter per theme he has started, in deck order: known well, started, and the rest of it. */
export function ThemeProgress({ themes, progress }: { themes: Theme[]; progress: ReadonlyMap<string, Progress> }) {
  const t = useT('stats')
  const words = useT('phrases').show
  const some = themes.flatMap((theme) => {
    const p = progress.get(theme.id)
    return p?.started ? [{ theme, ...p }] : []
  })
  return (
    <div>
      {some.some((p) => p.known > 0) && (
        <div className="mb-4 flex gap-4 text-[13px] text-muted" aria-hidden>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-accent" />
            {words.known}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-accent/45" />
            {words.started}
          </span>
        </div>
      )}
      <ul className="flex flex-col gap-4">
        {some.map(({ theme, started, known, total }) => (
          <li key={theme.id}>
            {/* The numbers go below a name that is one long word (small phones, large text). */}
            <div className="flex flex-wrap items-baseline gap-x-2 text-[15px]">
              <span aria-hidden>{theme.emoji}</span>
              <span className="min-w-min flex-1 font-medium text-pretty">{theme.label}</span>
              <span className="ml-auto text-[13px] tabular-nums text-muted">
                <span className="font-semibold text-fg">{started}</span> / {total}
              </span>
            </div>
            <div className="mt-1.5 flex h-2 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={t.theme(theme.label, started, total, known)}>
              {known > 0 && <div className="min-w-1.5 bg-accent" style={{ flexGrow: known }} />}
              {started > known && <div className="min-w-1.5 bg-accent/45" style={{ flexGrow: started - known }} />}
              {total > started && <div className="bg-line" style={{ flexGrow: total - started }} />}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
