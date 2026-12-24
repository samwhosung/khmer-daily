import { useRef } from 'react'
import { ArrowLeft, Search, X } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'

interface SearchBarProps {
  value: string
  onChange: (v: string) => void
  /** In use: the screen makes room for results and Cancel shows. */
  active: boolean
  onStart: () => void
  /** Clear the search and leave it. */
  onCancel: () => void
}

export function SearchBar({ value, onChange, active, onStart, onCancel }: SearchBarProps) {
  const input = useRef<HTMLInputElement>(null)
  const t = useT('phrases')
  const c = useT('common')
  const cancel = () => {
    input.current?.blur()
    onCancel()
  }
  return (
    <div className="flex items-center gap-1">
      <div className="relative min-w-0 flex-1">
        <Search size={20} className={cn('pointer-events-none absolute left-4 max-[319px]:left-3 top-1/2 -translate-y-1/2 text-muted', value && 'max-[319px]:hidden')} aria-hidden />
        <input
          ref={input}
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={onStart}
          onKeyDown={(e) => {
            // Results show as he types, so the keyboard's search key only has to get the keyboard out of the way.
            if (e.key === 'Enter') input.current?.blur()
            if (e.key === 'Escape') {
              e.preventDefault() // the search listens for Back too (ui/useModal)
              cancel()
            }
          }}
          placeholder={t.search.placeholder}
          aria-label={t.list.search}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="search"
          className={cn(
            'h-12 w-full rounded-full border border-line bg-surface pl-12 text-[16px] placeholder:text-ellipsis placeholder:text-muted focus:border-accent focus:outline-none [&::-webkit-search-cancel-button]:hidden',
            // With big phone text there's just enough room for the words that say what to type.
            !value && 'max-[319px]:pl-10',
            'max-[319px]:placeholder:text-[14px] max-[319px]:khmer:placeholder:text-[13px]',
            value ? 'pr-12 max-[319px]:pl-3 max-[319px]:pr-10' : 'pr-3',
          )}
        />
        {value && (
          <button
            type="button"
            aria-label={t.list.clearSearch}
            onClick={() => {
              onChange('')
              input.current?.focus()
            }}
            className="absolute right-1 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:text-fg"
          >
            <X size={18} />
          </button>
        )}
      </div>
      {active && (
        // With big phone text an arrow: the box needs the room for what he types.
        <button type="button" onClick={cancel} aria-label={c.cancel} className="-mr-2 inline-flex h-12 min-w-11 shrink-0 items-center justify-center rounded-full px-2.5 text-[16px] font-medium text-accent">
          <span className="max-[319px]:hidden">{c.cancel}</span>
          <ArrowLeft size={22} className="min-[320px]:hidden" aria-hidden />
        </button>
      )}
    </div>
  )
}
