import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { Note } from '@shared/content'
import { useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { Art } from '../Art'
import { lookAlikes, whoseLine } from './groups'
import { FROM_LIST, phrasebookMemory } from './memory'

/** A few phrases in one short row that scrolls sideways (Saved, Recent), with its heading. Nothing when empty. */
export function PhraseStrip({ title, notes, action }: { title: string; notes: Note[]; action?: ReactNode }) {
  const { face, targetLang } = useFace()
  const t = useT('phrases').list
  // Whose line it is only where two cards would read the same ("I miss you", his and hers).
  const twins = lookAlikes(notes, (n) => face(n).meaning)
  if (!notes.length) return null
  return (
    <section aria-label={title} className="mt-4">
      <div className="mb-1.5 flex min-h-6 items-center justify-between gap-3 px-1">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {action}
      </div>
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {notes.map((n) => {
          const whose = twins.has(n.id) && whoseLine(n)
          return (
            <li key={n.id} className="shrink-0">
              <Link
                to={`/phrases/${n.id}`}
                state={FROM_LIST}
                // Swiping there goes through this row.
                onClick={() => (phrasebookMemory.list = notes.map((x) => x.id))}
                className="flex h-16 max-w-56 items-center gap-2 rounded-card border border-line bg-surface px-3 transition-colors hover:bg-surface-2"
              >
                <Art noteId={n.id} className="size-10" />
                {n.lines ? (
                  // A conversation's title isn't what its first line means: the same two lines as in PhraseList.
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-semibold leading-snug">
                      <span aria-hidden>🎧</span> {face(n).meaning}
                    </span>
                    <span lang={targetLang} className="block truncate text-[14px] leading-snug text-accent">
                      {n.lines[0].r} …
                    </span>
                  </span>
                ) : (
                  <span className="min-w-0">
                    <span lang={targetLang} className="block truncate text-[15px] font-semibold leading-snug text-accent">
                      {n.r}
                    </span>
                    <span className="flex items-baseline gap-1.5 text-[14px] leading-snug">
                      <span className="truncate khmer:text-[15px]">{face(n).meaning}</span>
                      {whose && <span className="shrink-0 text-[13px] text-muted">{t[whose]}</span>}
                    </span>
                  </span>
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
