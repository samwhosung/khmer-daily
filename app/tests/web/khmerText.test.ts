import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import type { Deck } from '@shared/content'
import { compactKhmer, cutMessage, hasKhmer, khmerPairs, oneSpelling } from '@web/lib/khmerText'
import { search, resultNotes } from '@web/lib/search'

vi.setConfig({ testTimeout: 60_000 }) // the first one reads the whole deck, and the computer may be busy
const file = 'content/deck.json'
const deck = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Deck) : (null as unknown as Deck)

/** Messages the way she'd type them, how they're cut (romanized; [as written] when unknown), and a phrase that must be near. */
const MESSAGES: [message: string, cut: string, near?: string][] = [
  ['បងនៅណាហើយ', 'bong nov na haey', 'where-are-you'],
  ['អូននឹកបងណាស់', 'oun neuk bong nah', 'she-misses-you'],
  ['ញ៉ាំបាយនៅ', 'nyam bai nov', 'eaten-yet'],
  ['អូនស្រឡាញ់បងណាស់់់', 'oun sro-lanh bong nah', 'she-loves-you'],
  ['បងញុាំបាយហេីយនៅ? 😊', 'bong nyam bai haey nov', 'she-asks-eaten'],
  ['បងធ្វើអីហ្នឹង', 'bong tveu ey neung', 'whatcha-doing'],
  ['មកផ្ទះឆាប់ៗណា', 'mok pteah chap-chap na', 'come-home-early'],
  ['អូនខឹងបងហើយ', 'oun kheung bong haey', 'she-mad-at-you'],
  ['ថ្ងៃនេះហត់ណាស់', 'tngai nih hot nah', 'tired-today'],
  ['យប់នេះបងទៅណា', 'yup nih bong tov na', 'where-to-driver'],
  ['បងដេកលក់ស្រួលទេ', 'bong dek luok sruol te', 'slept-well-q'],
  ['ហេតុអីបងអត់ឆ្លើយ', 'het-ey bong ot chlaey', 'read-no-reply'],
  ['បងកុហកអូន!!', 'bong ko-hok oun', 'you-lied-to-me'],
  ['ស្អែកជួបគ្នាម៉ោងប៉ុន្មាន', "s'aek juop knea maong pon-maan", 'see-you-tomorrow'],
  ['ម៉ាក់អូនសួររកបង', 'mak oun suo rok bong', 'mom-asked-about-you'],
  ['អូនឈឺក្បាល', 'oun cheu kbaal', 'headache'],
  ['ផ្ញើលុយមកអូនផង 🙏', 'pnyae luy mok oun pong', 'send-me-money'],
  ['ទិញឱ្យអូនមួយផង', 'tinh aoy oun muoy pong', 'buy-me-one-too'],
  ['អូនដល់ផ្ទះហើយ', 'oun dol pteah haey', 'made-it'],
  ['បងនៅជាមួយអ្នកណា', 'bong nov jea-muoy neak na', 'who-are-you-with'],
  ['មេឃភ្លៀងហើយបងជិះម៉ូតូយឺតៗ', 'mek plieng haey bong jih mo-to yeut-yeut', 'ride-carefully'],
  ['តោះទៅញ៉ាំកាហ្វេ', 'tawh tov nyam kaa-fe', 'coffee-with-me-q'],
  ['អូនងងុយហេីយ', 'oun ngo-nguy haey', 'so-sleepy'],
  ['សុំទោសបង អូនរវល់', 'som toh bong oun ro-vuol', 'sorry-was-busy'],
  ['អូន miss you បងងងង', 'oun [miss] [you] bong'],
  ['សុភានៅណា', '[សុភា] nov na'],
]

describe.skipIf(!deck)('a message in Khmer', () => {
  it.each(MESSAGES)('%s', (message, cut, near) => {
    const parts = cutMessage(message, deck.lexicon)
    expect(parts.map((p) => (p.km ? deck.lexicon[p.km].r : `[${p.text}]`)).join(' ')).toBe(cut)
    if (near) expect(resultNotes(search(deck, message)).map((n) => n.id)).toContain(near)
  })

  it('offers what he could answer, never her own next line', () => {
    const { message } = search(deck, 'បងនៅណាហើយ')
    expect(message!.replies.map((r) => r.r)).toContain('bong nov pteah')
    expect(message!.replies.length).toBeLessThanOrEqual(3)
    expect(message!.replies.every((r) => r.by !== 'them')).toBe(true)
  })

  it('is only for more than one word', () => {
    expect(search(deck, 'អរគុណ').message).toBeUndefined()
    expect(search(deck, 'អរគុណ').words.map((w) => w.r)).toEqual(['aw-kun'])
  })
})

describe('a word in a text', () => {
  it('is there as itself, not as a piece of a letter group', () => {
    expect(hasKhmer('ចង់រាំទេ', 'រាំ')).toBe(true)
    expect(hasKhmer('ប្រាំមួយ', 'រាំ')).toBe(false) // "dance" in "six"
    expect(hasKhmer('ចាំបន្តិច', 'ចា')).toBe(false)
    expect(hasKhmer('ចាំបន្តិច', 'ចា', true)).toBe(true) // while he's still typing it
  })
  it('keeps ice (ទឹកកក) apart from water, and still reads a stretched word', () => {
    expect(oneSpelling('ទឹកកក')).toBe('ទឹកកក')
    expect(oneSpelling('បងងងង')).toBe('បង')
  })
  it('two words for one thing are one, where they are words', () => {
    expect(oneSpelling('ចង់ហូបអី')).toBe(oneSpelling('ចង់ញ៉ាំអ្វី'))
    expect(oneSpelling('ម្ហូប')).toBe('ម្ហូប')
  })
})

it('splits Khmer into pairs of whole letter groups', () => {
  expect(khmerPairs('ប៉ុន្មាន')).toEqual(['ប៉ុន្មា', 'ន្មាន'])
})

describe('two spellings that look the same (ដ and ត under another letter)', () => {
  it('are one', () => {
    const [ta, da] = ['សួស\u17d2តី', 'សួស\u17d2ដី']
    expect(ta).not.toBe(da)
    expect(compactKhmer(da)).toBe(ta)
    // ដ on its own is a letter of its own.
    expect(compactKhmer('ដប់ តប់')).toBe('ដប់តប់')
  })
  it.skipIf(!deck)('find the same phrases', () => {
    const ids = (q: string) => resultNotes(search(deck!, q)).map((n) => n.id)
    for (const word of ['សួស្តី', 'ក្តៅ', 'ស្តាប់', 'បន្តិច', 'សួស្តីបងសុខសប្បាយទេ']) {
      expect(ids(word).length, word).toBeGreaterThan(0)
      expect(ids(word.replaceAll('\u17d2ត', '\u17d2ដ')), word).toEqual(ids(word))
    }
  })
})
