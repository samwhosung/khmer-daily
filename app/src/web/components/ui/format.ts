// Small, locale-aware formatting helpers shared by the screens, in the interface language.
import { currentLang, tr } from '../../lib/i18n'

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

/** "1 review", "3 reviews" (Khmer has no plural: "3 ដង"). */
export const plural = (n: number, unit: string) => (currentLang() === 'km' ? `${n} ${unit}` : `${n} ${unit}${n === 1 ? '' : 's'}`)

/** "in 10 min", "in 3 hours", "in 5 days", "in 2 months"; "now" when past. */
export function fromNow(at: number, now = Date.now()): string {
  const t = tr('common').time
  const d = at - now
  if (d < MIN) return t.now
  if (d < HOUR) return t.inMinutes(Math.round(d / MIN))
  if (d < DAY) return t.inHours(Math.round(d / HOUR))
  if (d < 14 * DAY) return t.inDays(Math.round(d / DAY))
  if (d < 60 * DAY) return t.inWeeks(Math.round(d / (7 * DAY)))
  if (d < 365 * DAY) return t.inMonths(Math.round(d / (30 * DAY)))
  return t.inYears(Math.round(d / (365 * DAY)))
}

/** "just now", "5 min ago", "3 hours ago", "yesterday", "4 days ago", else a date. */
export function ago(at: number, now = Date.now()): string {
  const t = tr('common').time
  const d = now - at
  if (d < MIN) return t.justNow
  if (d < HOUR) return t.minutesAgo(Math.round(d / MIN))
  if (d < DAY) return t.hoursAgo(Math.round(d / HOUR))
  if (d < 2 * DAY) return t.yesterday
  if (d < 7 * DAY) return t.daysAgo(Math.round(d / DAY))
  return shortDate(at)
}

const KM_WEEKDAYS = ['អាទិត្យ', 'ច័ន្ទ', 'អង្គារ', 'ពុធ', 'ព្រហស្បតិ៍', 'សុក្រ', 'សៅរ៍']
const KM_WEEKDAYS_NARROW = ['អា', 'ច', 'អ', 'ពុ', 'ព្រ', 'សុ', 'ស']
const KM_MONTHS = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ']

/**
 * A date in the interface language. Khmer is spelled out here ("ថ្ងៃអាទិត្យ 25 តុលា"):
 * browsers often ship without Khmer date data and print "M10 25". English follows a
 * phone set to some English (15 October in Britain); any other phone gets plain American English, not its own
 * language in the middle of an English screen.
 */
export function formatDate(at: number | Date, opts: Intl.DateTimeFormatOptions): string {
  const d = new Date(at)
  if (currentLang() === 'km') {
    const parts: string[] = []
    if (opts.weekday === 'narrow') return KM_WEEKDAYS_NARROW[d.getDay()]
    if (opts.weekday) parts.push(opts.weekday === 'long' ? `ថ្ងៃ${KM_WEEKDAYS[d.getDay()]}` : KM_WEEKDAYS[d.getDay()])
    if (opts.day) parts.push(String(d.getDate()))
    if (opts.month) parts.push(KM_MONTHS[d.getMonth()])
    if (opts.year) parts.push(String(d.getFullYear()))
    return parts.join(' ')
  }
  const phone = globalThis.navigator?.language ?? ''
  return d.toLocaleDateString(/^en(-\w+)*$/i.test(phone) ? phone : 'en-US', opts)
}

/** "15 Oct" (adds the year when it isn't this year). */
export function shortDate(at: number): string {
  const sameYear = new Date(at).getFullYear() === new Date().getFullYear()
  return formatDate(at, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
}

/** Minutes as "45 min" or "3 h 20 min". */
export function duration(minutes: number): string {
  const t = tr('common').time
  const m = Math.round(minutes)
  if (m < 60) return t.minutes(m)
  const h = Math.floor(m / 60)
  return m % 60 ? t.hoursMinutes(h, m % 60) : t.hours(h)
}
