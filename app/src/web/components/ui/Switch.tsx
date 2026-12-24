import { cn } from '../../lib/cn'

/** iOS-style toggle. Pass `labelledBy` (or `label`) so it's announced properly. */
export function Switch({
  id,
  checked,
  onChange,
  label,
  labelledBy,
}: {
  id?: string
  checked: boolean
  onChange: (checked: boolean) => void
  label?: string
  labelledBy?: string
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-labelledby={labelledBy}
      onClick={() => onChange(!checked)}
      className="inline-flex h-11 shrink-0 items-center"
    >
      <span className={cn('relative h-7 w-12 rounded-full transition-colors duration-200', checked ? 'bg-accent' : 'bg-muted/70')}>
        <span
          className={cn(
            'absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out',
            checked && 'translate-x-5',
          )}
        />
      </span>
    </button>
  )
}
