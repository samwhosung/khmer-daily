import { useId, type ReactNode } from 'react'
import { Minus, Plus } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'
import { Card, SectionTitle } from '../ui/Card'
import { IconButton } from '../ui/IconButton'
import { Switch } from '../ui/Switch'

/** A titled group of settings rows. */
export function Group({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id}>
      <SectionTitle id={id}>{title}</SectionTitle>
      <Card className="divide-y divide-line">{children}</Card>
      {note && <p className="mt-2 px-1 text-[13px] text-muted">{note}</p>}
    </section>
  )
}

/** Label (+ optional description) on the left, a control on the right. `wrap`: the least room for the words; without it, a wide control goes below them. `labelFor`: the control the words turn on and off too. */
export function Row({ label, hint, labelId, labelFor, wrap, children }: { label: ReactNode; hint?: ReactNode; labelId?: string; labelFor?: string; wrap?: 'min-w-24' | 'min-w-40'; children?: ReactNode }) {
  const Words = labelFor ? 'label' : 'div'
  return (
    <div className={cn('flex min-h-14 items-center gap-3 px-4 py-2.5', wrap && 'flex-wrap')}>
      <Words htmlFor={labelFor} className={cn('flex-1', wrap ?? 'min-w-0', labelFor && 'cursor-pointer')}>
        <div id={labelId} className="text-[16px]">
          {label}
        </div>
        {hint && <div className="text-[13px] text-muted">{hint}</div>}
      </Words>
      {children}
    </div>
  )
}

export function SwitchRow({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId()
  return (
    <Row label={label} hint={hint} labelId={id} labelFor={`${id}-switch`}>
      <Switch id={`${id}-switch`} checked={checked} onChange={onChange} labelledBy={id} />
    </Row>
  )
}

export function StepperRow({
  label,
  hint,
  value,
  onChange,
  step,
  min,
  max,
}: {
  label: string
  hint?: string
  value: number
  onChange: (v: number) => void
  step: number
  min: number
  max: number
}) {
  const t = useT('settings').stepper
  const clamp = (v: number) => Math.min(max, Math.max(min, v))
  return (
    <Row label={label} hint={hint} wrap="min-w-24">
      <div className="ml-auto flex items-center gap-1" role="group" aria-label={label}>
        <IconButton label={t.fewer(label)} tone="soft" disabled={value <= min} onClick={() => onChange(clamp(value - step))}>
          <Minus size={16} />
        </IconButton>
        <output aria-live="polite" className="w-11 text-center text-[17px] font-semibold tabular-nums">
          {value}
        </output>
        <IconButton label={t.more(label)} tone="soft" disabled={value >= max} onClick={() => onChange(clamp(value + step))}>
          <Plus size={16} />
        </IconButton>
      </div>
    </Row>
  )
}
