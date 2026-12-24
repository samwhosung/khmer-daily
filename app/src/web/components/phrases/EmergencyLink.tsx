import { Link } from 'react-router'
import { ChevronRight, Siren } from 'lucide-react'
import { APP_COURSE } from '../../lib/app'
import { NUMBERS } from '../../lib/emergency'
import { useT } from '../../lib/i18n'

/** The theme of emergencies in Khmer Daily (English Daily's is `help`, and it has no Emergency page). */
export const EMERGENCY = 'emergency'

/** The page with the numbers to call, for whoever didn't come by the button: on top of the emergencies theme, and of a search for "ambulance". */
export function EmergencyLink() {
  const t = useT('emergency')
  if (APP_COURSE !== 'km') return null
  return (
    <Link to="/emergency" className="mb-1 mt-2 flex min-h-14 items-center gap-3 rounded-card bg-again-soft px-4 py-2.5 transition-[filter] hover:brightness-105">
      <Siren size={20} aria-hidden className="shrink-0 text-again" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{t.numbers}</span>
        <span className="block text-[13px]">{t.numbersSub(NUMBERS.map((n) => n.number).join(', '))}</span>
      </span>
      <ChevronRight size={18} aria-hidden className="shrink-0 text-muted" />
    </Link>
  )
}
