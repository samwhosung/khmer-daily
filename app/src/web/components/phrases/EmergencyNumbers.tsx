import { useEffect } from 'react'
import { Ambulance, Flame, Phone, ShieldAlert } from 'lucide-react'
import type { Deck } from '@shared/content'
import { APP_COURSE } from '../../lib/app'
import { prefetch } from '../../lib/audio'
import { emergencyAudio, FOREIGNERS_LINES, NUMBERS } from '../../lib/emergency'
import { useT } from '../../lib/i18n'

/** The theme of emergencies in Khmer Daily (English Daily's is `help`: whoever uses that can call in Khmer). */
export const EMERGENCY = 'emergency'

const ICONS = { ambulance: Ambulance, police: ShieldAlert, fire: Flame }

/**
 * The numbers to call, a tap each: above a search for "ambulance", and on top of the emergencies theme. There (`deck`) with
 * the lines for foreigners and what to know before calling; and the sounds of the emergency phrases are saved, so that they
 * play without signal later.
 */
export function EmergencyNumbers({ deck }: { deck?: Deck }) {
  const t = useT('emergency')
  useEffect(() => void (deck && APP_COURSE === 'km' && prefetch(emergencyAudio(deck))), [deck])
  if (APP_COURSE !== 'km') return null
  return (
    <section aria-label={t.numbers} className="mb-1 mt-2 rounded-card bg-again-soft px-4 py-2">
      <div className="flex flex-wrap justify-between gap-x-4">
        {NUMBERS.map(({ key, number }) => {
          const Icon = ICONS[key]
          return (
            <a key={key} href={`tel:${number}`} aria-label={t.call(t[key], number)} className="flex min-h-12 items-center gap-2">
              <Icon size={20} className="shrink-0 text-again" aria-hidden />
              <span>
                <span className="block text-[19px] font-bold leading-tight tabular-nums">{number}</span>
                <span className="block text-[13px] leading-tight">{t[key]}</span>
              </span>
            </a>
          )
        })}
      </div>
      {deck && (
        <div className="mt-1.5 border-t border-line pb-1 pt-2 text-[13px] leading-snug">
          <p>{t.foreigners}</p>
          <div className="flex flex-wrap gap-x-5">
            {FOREIGNERS_LINES.map(({ number, dial }) => (
              <a key={dial} href={`tel:${dial}`} aria-label={t.call(t.foreigners, number)} className="flex min-h-11 items-center gap-1.5 text-[15px] font-semibold tabular-nums">
                <Phone size={16} className="shrink-0 text-again" aria-hidden />
                {number}
              </a>
            ))}
          </div>
          <p>{t.warning}</p>
        </div>
      )}
    </section>
  )
}
