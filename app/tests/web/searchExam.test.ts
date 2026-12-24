// Whether the obvious phrase comes first, for some 700 searches (searchExam.ts). A few may miss: the course
// changes all the time, and the message says which ones to look at.
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import type { Deck } from '@shared/content'
import { resultNotes, search, type SearchResult } from '@web/lib/search'
import { ENGLISH_DAILY, FIRST_ENGLISH, FIRST_KHMER, KHMER_DAILY } from './searchExam'

vi.setConfig({ testTimeout: 400_000 }) // a few seconds; many times that on a busy computer

const PASS = 0.95
/** A small deck for trying things out can answer less than this share of them: then the rest says little. */
const ENOUGH = 0.7

interface Question {
  typed: string
  right: string[]
}

const questions = (exam: string): Question[] =>
  exam.split('\n').flatMap((line) => {
    const [typed, right] = line.split(' | ')
    return right ? [{ typed, right: right.split(' ') }] : []
  })

const isRight = (r: SearchResult, among: number) => {
  const top = resultNotes(r).slice(0, among).map((n) => n.id)
  return (right: string) => {
    if (right === '-') return !resultNotes(r).length
    if (right === '#amount') return !!r.amount
    if (right.startsWith('@')) return !!r.places?.some((p) => p.pack?.id === right.slice(1))
    if (right.startsWith('#')) return !!r.places?.some((p) => !p.pack && p.label.toLowerCase().includes(right.slice(1)))
    return top.includes(right) || r.amount?.note?.id === right
  }
}

describe.each([
  ['Khmer Daily', 'deck.json', KHMER_DAILY, 1, 3],
  ['Khmer Daily, what has to come first', 'deck.json', FIRST_KHMER, 1, 1],
  ['Khmer Daily, a woman’s (every third question: it’s nearly the same deck)', 'deck-woman.json', KHMER_DAILY, 3, 3],
  ['English Daily', 'deck-en.json', ENGLISH_DAILY, 1, 3],
  ['English Daily, what has to come first', 'deck-en.json', FIRST_ENGLISH, 1, 1],
])('%s', (_, name, exam, every, among) => {
  const file = `content/${name}`
  const deck = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Deck) : null
  const text = deck?.notes.map((n) => `${n.en} ${n.find ?? ''}`.toLowerCase()).join('\n') ?? ''
  const ids = new Set([...(deck?.notes.map((n) => n.id) ?? []), ...(deck?.packs?.map((p) => `@${p.id}`) ?? [])])
  // Only what this deck can answer: not a phrase it hasn't got, nor "nothing" for one it has by now.
  const asked = questions(exam).filter(({ typed, right }) => (right[0] === '-' ? !text.includes(typed) : right.some((id) => id.startsWith('#') || ids.has(id)))).filter((_, i) => i % every === 0)

  it.skipIf(asked.length * every < ENOUGH * questions(exam).length)('finds what they mean', () => {
    const missed = asked.filter(({ typed, right }) => !right.some(isRight(search(deck!, typed), among))).map((q) => q.typed)
    expect(1 - missed.length / asked.length, `${missed.length} of ${asked.length} missed: ${missed.join(', ')}`).toBeGreaterThanOrEqual(PASS)
  })
})
