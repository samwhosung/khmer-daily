import { useNavigate } from 'react-router'
import type { DrillSet } from '../../lib/drill'
import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'
import { Segmented } from '../ui/Segmented'

/**
 * Hear them or say them, and prices, times or phone numbers where there is a choice: above the first question and at the
 * end of a round. Another one takes this one's place in history.
 */
export function NumberSwitches({ kind, kinds, say = false, className }: { kind: DrillSet; kinds: DrillSet[]; say?: boolean; className?: string }) {
  const navigate = useNavigate()
  const t = useT('enapp').numbers
  const go = (set: DrillSet, how: boolean) => navigate(`/drill/${set}${how ? '/say' : ''}`, { replace: true })
  return (
    <div className={cn('flex flex-wrap justify-center gap-x-4 gap-y-2', className)}>
      <Segmented
        label={t.way.label}
        value={say ? 'say' : 'hear'}
        onChange={(way) => go(kind, way === 'say')}
        options={[
          { value: 'hear', label: t.way.hear },
          { value: 'say', label: t.way.say },
        ]}
      />
      {kinds.length > 1 && <Segmented label={t.pick} value={kind} onChange={(k) => go(k, say)} options={kinds.map((k) => ({ value: k, label: t.short[k] }))} />}
    </div>
  )
}
