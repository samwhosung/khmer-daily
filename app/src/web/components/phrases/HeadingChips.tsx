import { useT } from '../../lib/i18n'
import type { Section } from './groups'

/** Fewer headings than this are found by scrolling. */
const ENOUGH = 4

/** A theme's headings in a row that scrolls sideways; a tap goes to its place in the list. Outlined, so that nobody takes them for the filters above. */
export function HeadingChips({ sections, onJump }: { sections: Section[]; onJump: (at: number) => void }) {
  const { jump } = useT('stumbles')
  if (sections.filter((s) => s.label).length < ENOUGH) return null
  return (
    <nav
      aria-label={jump}
      className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {sections.map(
        ({ label }, i) =>
          label && (
            <button
              key={label}
              type="button"
              onClick={() => onJump(i)}
              className="relative inline-flex h-9 shrink-0 items-center rounded-full px-3 text-[13px] font-medium ring-1 ring-inset ring-line transition-colors after:absolute after:inset-x-0 after:-inset-y-1 hover:bg-surface-2"
            >
              {label}
            </button>
          ),
      )}
    </nav>
  )
}
