import { afterEach, expect, it, vi } from 'vitest'
import { formatDate } from '@web/components/ui/format'
import { num } from '@web/lib/num'

// Khmer Daily's screens are English: a German or French phone gets plain English dates and numbers, not half of its own.
afterEach(() => vi.unstubAllGlobals())
const on = (language: string) => {
  vi.stubGlobal('navigator', { language })
  return formatDate(new Date(2026, 11, 10), { weekday: 'long', day: 'numeric', month: 'long' })
}

it('dates are in English on every phone', () => {
  for (const language of ['de-DE', 'fr-FR', 'km-KH', 'en-US']) expect(on(language)).toBe('Thursday, December 10')
  expect(on('en-GB')).toMatch(/^Thursday,? 10 December$/)
})

it('numbers are written the English way', () => expect(num(4871)).toBe('4,871'))
