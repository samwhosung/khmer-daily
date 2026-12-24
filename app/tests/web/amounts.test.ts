import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Deck } from '@shared/content'
import { amountClips, amountWordClips, figures, parseAmount, sayAmount, sayFigures } from '@web/lib/amounts'

describe('parseAmount', () => {
  const read = (q: string) => {
    const a = parseAmount(q)
    return a && [a.kind, a.value, a.display]
  }

  it('reads riel, dollars and plain numbers', () => {
    expect(read('15000')).toEqual(['riel', 15000, '15,000 riel'])
    expect(read(' 15,000 ')).toEqual(['riel', 15000, '15,000 riel'])
    expect(read('15 000')).toEqual(['riel', 15000, '15,000 riel'])
    expect(read('15k')).toEqual(['riel', 15000, '15,000 riel'])
    expect(read('2.5k')).toEqual(['riel', 2500, '2,500 riel'])
    expect(read('5000 riel')).toEqual(['riel', 5000, '5,000 riel'])
    expect(read('១៥០០០៛')).toEqual(['riel', 15000, '15,000 riel'])
    expect(read('100')).toEqual(['riel', 100, '100 riel'])
    expect(read('$5')).toEqual(['usd', 5, '$5'])
    expect(read('2.50')).toEqual(['usd', 2.5, '$2.50'])
    expect(read('2.5')).toEqual(['usd', 2.5, '$2.50'])
    expect(read('$1500')).toEqual(['usd', 1500, '$1,500'])
    expect(read('20 dollars')).toEqual(['usd', 20, '$20'])
    expect(read('42')).toEqual(['number', 42, '42'])
    expect(read('0')).toEqual(['number', 0, '0'])
  })

  it('takes what no riel note can pay as a plain number', () => {
    expect(read('2026')).toEqual(['number', 2026, '2,026'])
    expect(read('50 riel')).toBeNull()
  })

  it('reads numbers in words as figures, and writes figures out in Khmer', () => {
    expect(figures('I am sixty-three')).toBe('I am 63')
    expect(figures('Forty nine')).toBe('49')
    expect(figures('seventeen dollars')).toBe('17 dollars')
    expect(figures('one tenth, often')).toBe('one tenth, often')
    expect(sayFigures('ម៉ោង 5')).toBe('ម៉ោង ប្រាំ')
    expect(sayFigures('១៥ដុល្លារ')).toBe('ដប់ប្រាំដុល្លារ')
    expect(sayFigures('៤,០០០រៀល')).toBe('បួនពាន់រៀល')
    expect(sayFigures('ម៉ោង ៥:៣០')).toBe('ម៉ោង 5:30') // a time isn't two numbers
  })

  it('leaves everything else to the search', () => {
    for (const q of ['', 'one', '5 beers', '1.234', '012 345 678', '$', '99999999999', '15-20']) expect(read(q), q).toBeNull()
  })
})

const file = 'content/deck.json'
describe.skipIf(!existsSync(file))('sayAmount, with the real deck', () => {
  const deck = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Deck) : (null as unknown as Deck)
  const say = (q: string) => sayAmount(deck, parseAmount(q)!)?.r

  it('says every price of the drill the way the drill does', () => {
    const prices = deck.drill!.prices
    expect(prices.length).toBeGreaterThan(150)
    const odd: string[] = []
    for (const p of prices) {
      // "$3 + 2,000 riel" is $3.50 to the app, which says "and a half": put the drill's two halves together.
      const [first, rest] = p.display.split(' + ')
      const said = [true, false].map((short) => {
        const parts = [first, rest].filter(Boolean).map((d) => sayAmount(deck, parseAmount(d)!, short)!)
        return { km: parts.map((x) => x.km).join(''), r: parts.map((x) => x.r).join(' ') }
      })
      // What the drill adds around the amount: "that comes to" before it, "riel" and "bong" after it.
      const km = p.km.replace(/ /g, '').replace(/^អស់/, '').replace(/បង$/, '').replace(/រៀល$/, '')
      const r = p.r.replace(/^awh /, '').replace(/ bong$/, '').replace(/ riel$/, '')
      if (!said.some((s) => s.km === km && s.r === r)) odd.push(p.id)
    }
    // Hand-written second ways of saying an amount ("ten five thousand"): the app teaches the usual one.
    expect(odd).toEqual(['pr-r15000-alt5', 'pr-r15000-alt6', 'pr-r100000-alt2', 'pr-usd35-alt1'])
  })

  it('uses the short way at a stall, and builds numbers the deck has no word for', () => {
    expect(say('15000')).toBe('muoy meun pram')
    expect(say('2500')).toBe('pi poan pram')
    expect(say('12500')).toBe('muoy meun pi poan pram roy')
    expect(say('2.50')).toBe('pi dol-laa kon-lah')
    expect(say('2.25')).toBe('pi dol-laa muoy poan')
    expect(say('0.50')).toBe('pi poan')
    expect(say('23')).toBe("m'pei-bei")
    expect(say('11')).toBe('dop-muoy')
    expect(say('250000')).toBe('pi saen pram meun')
    expect(say('1500000')).toBe('muoy lian pram saen')
    expect(say('$150')).toBe('muoy roy haa-sep dol-laa')
    expect(say('2026')).toBe("pi poan m'pei-pram-muoy")
    expect(sayAmount(deck, parseAmount('2.25')!)?.about).toBeUndefined()
  })

  it('says a price nobody can pay exactly as the nearest one', () => {
    const said = (q: string) => {
      const a = sayAmount(deck, parseAmount(q)!)
      return [a?.about, a?.display, a?.r]
    }
    expect(said('$19.99')).toEqual([true, '$20', "m'pei dol-laa"])
    expect(said('2.51')).toEqual([true, '$2.50', 'pi dol-laa kon-lah'])
    expect(said('0.01')).toEqual([true, '$0.03', 'muoy roy'])
  })

  it('a woman hears a woman', () => {
    const hers: Deck = { ...deck, learner: 'woman' }
    const said = (q: string) => sayAmount(hers, parseAmount(q)!)!
    expect(amountClips(hers, said('7'))?.audio).toBe(deck.lexicon['ប្រាំពីរ'].audio)
    expect(amountWordClips(hers, said('13000'))).toEqual(['មួយ', 'ម៉ឺន', 'បី', 'ពាន់'].map((w) => deck.lexicon[w].audio))
  })

  it('plays a clip that says it all when the deck has one, his voice first', () => {
    const clip = (q: string) => amountClips(deck, sayAmount(deck, parseAmount(q)!)!)
    const note = deck.notes.find((n) => n.id === 'price-15000')!
    expect(clip('15000')?.audio).toBe(note.sayAudio ?? deck.drill!.prices.find((p) => p.id === 'pr-r15000-col-m')!.audio)
    expect(clip('7')?.audio).toBe(deck.lexicon['ប្រាំពីរ'].audioM)
    expect(clip('14000')?.audio).toBe(deck.drill!.prices.find((p) => p.id === 'pr-r14000-full')!.audio)
    // Nothing says 13,000 in one go: its words, to be joined.
    expect(clip('13000')).toBeNull()
    expect(amountWordClips(deck, sayAmount(deck, parseAmount('13000')!)!)).toEqual(['មួយ', 'ម៉ឺន', 'បី', 'ពាន់'].map((w) => deck.lexicon[w].audioM))
  })
})
