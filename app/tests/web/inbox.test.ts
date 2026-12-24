import { describe, expect, it } from 'vitest'
import { APP_FEEDBACK_ID, WANTED, type AdminFlag } from '@shared/api'
import { contactParts, hasKhmer, sortInbox, translateUrl } from '@web/lib/admin/inbox'

let n = 0
const flag = (over: Partial<AdminFlag>): AdminFlag => ({ id: `f${++n}`, noteId: 'hello', kind: 'wrong', text: null, suggestion: null, deckVersion: 'd', device: 1, fromDevice: 1, synced: false, phone: null, createdAt: 1000 - n, ...over })

describe('the inbox', () => {
  it('has messages, one row per phrase, and a tally of wishes, the most asked for first', () => {
    const km = APP_FEEDBACK_ID.km
    const inbox = sortInbox([
      flag({ noteId: km, kind: 'comment', text: 'Love it' }),
      flag({ noteId: 'rice' }),
      flag({ noteId: 'hello', text: 'tone' }),
      flag({ noteId: km, kind: 'comment', text: `${WANTED}Helmet` }),
      flag({ noteId: 'hello' }),
      flag({ noteId: km, kind: 'comment', text: `${WANTED}ice cream` }),
      flag({ noteId: km, kind: 'comment', text: `${WANTED}ice  cream!` }),
      flag({ noteId: APP_FEEDBACK_ID.en, kind: 'comment', text: `${WANTED}ice cream` }),
    ])
    expect(inbox.messages.map((l) => l.map((f) => f.text))).toEqual([['Love it']])
    expect(inbox.phrases.map((p) => [p.noteId, p.flags.length])).toEqual([['hello', 2], ['rice', 1]])
    expect(inbox.wished.map((w) => [w.text, w.flags.length])).toEqual([['ice cream', 2], ['Helmet', 1], ['ice cream', 1]])
  })
})

it('puts a flood from one phone in one row', () => {
  const spam = Array.from({ length: 6 }, () => flag({ noteId: APP_FEEDBACK_ID.km, kind: 'comment', text: 'x', device: 3, fromDevice: 6 }))
  const { messages } = sortInbox([spam[0], flag({ noteId: APP_FEEDBACK_ID.km, kind: 'comment', text: 'A real one' }), ...spam.slice(1)])
  expect(messages.map((m) => m.length)).toEqual([6, 1])
})

describe('how to reach someone', () => {
  const links = (text: string) => contactParts(text).flatMap((p) => (p.href ? [p.href] : []))
  it.each([
    ['bopha@example.com', ['mailto:bopha@example.com']],
    ['Telegram @bopha_99', ['https://t.me/bopha_99']],
    ['telegram: bopha99', ['https://t.me/bopha99']],
    ['t.me/bopha99', ['https://t.me/bopha99']],
    ['012 000 222', ['tel:+85512000222']],
    ['WhatsApp +1 555 0100 200', ['https://wa.me/15550100200']],
    ['Tele 096 0000 222', ['https://t.me/+855960000222']],
    ['https://www.facebook.com/some.one', ['https://www.facebook.com/some.one']],
    ['bopha@example.com or @bopha', ['mailto:bopha@example.com', 'https://t.me/bopha']],
    ['call me maybe', []],
    ['1234', []],
  ])('%s', (text, hrefs) => {
    expect(links(text)).toEqual(hrefs)
    expect(contactParts(text).map((p) => p.text).join('')).toBe(text) // nothing he wrote gets lost
  })

  it('never links anywhere else: strangers write these', () => {
    for (const text of ['https://evil.example/login', 'javascript:alert(1)/x', 'http://t.me.evil.example/x', 'data:text/html/x', 'https://t.me@evil.example/x']) expect(links(text)).toEqual([])
  })
})

it('offers Google Translate for Khmer only, cut short', () => {
  expect([hasKhmer('hello'), hasKhmer(null), hasKhmer('ok សួស្តី')]).toEqual([false, false, true])
  expect(translateUrl('ក'.repeat(5000)).length).toBeLessThan(11_000)
  expect(translateUrl('ក'.repeat(1199) + '😀😀')).toContain(encodeURIComponent('ក😀')) // not cut through the middle of an emoji: that throws
  expect(new URL(translateUrl('សួស្តី & ok?')).searchParams.get('text')).toBe('សួស្តី & ok?')
})
