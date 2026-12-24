import { expect, it } from 'vitest'
import texts from '@web/lib/i18n/about'
import open from '@web/lib/i18n/open'
import settings from '@web/lib/i18n/settings'

const flat = (t: object) => JSON.stringify(t)

it('nothing private or invented on the public pages', () => {
  for (const t of [texts.en, texts.km]) expect(flat(t)).not.toMatch(/@|\d+\.\d+\.\d+\.\d+|Kampot|កំពត/)
})

it('English Daily has nothing about bedroom talk, which it doesn’t have; who lent their voice reads Khmer, so it’s in both', () => {
  expect(texts.km.privacy.sections).toHaveLength(texts.en.privacy.sections.length)
  expect(flat(texts.km.privacy)).toContain('ថតសំឡេងឲ្យ Khmer Daily')
  expect(flat(texts.en.privacy)).toContain('Bedroom')
  expect(flat(texts.km)).not.toMatch(/លើគ្រែ/)
})

it('has the whole list of what the anonymous numbers are: Settings only says one sentence and links here', () => {
  for (const lang of ['en', 'km'] as const) expect(texts[lang].privacy.sections.flatMap((s) => s.parts)).toEqual(expect.arrayContaining([settings[lang].privacy.note, settings[lang].privacy.also]))
})

it('About says how far the phrases can be trusted, and Privacy that a correction becomes free for all but the message doesn’t', () => {
  for (const lang of ['en', 'km'] as const) expect(flat(texts[lang].about)).toContain(open[lang].aiWrote)
  expect(flat(texts.en.privacy)).toContain('Your name and your message don’t.')
  for (const t of [texts.en, texts.km]) expect(flat(t.privacy)).toMatch(/Claude.*Anthropic/)
})
