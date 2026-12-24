import { describe, expect, it } from 'vitest'
import { cueFor, situationOf, type Note } from '@shared/content'

// decisions/0010: each side of a card shows its own line above the prompt.
const base: Note = {
  id: 'tiny-bit', pos: 5, theme: 'basics', band: 1, dir: 'LS', km: 'ចេះ បន្តិចបន្តួច', r: 'jeh bontech bontouch',
  en: 'Just a tiny bit', ctx: '🙂 about your Khmer', spk: 'm', words: [], audio: 'a.mp3', audioSlow: 'as.mp3',
}
const question: Note = { ...base, id: 'speak-khmer-q', en: 'Can you speak Khmer?', ctx: '🙂 people surprised you tried' }
const notes = new Map([[question.id, question]])
const get = (id: string) => notes.get(id)

describe('cueFor', () => {
  it('an older deck (no lead) shows its ctx on every side but the scene', () => {
    for (const kind of ['listen', 'say', 'reply', 'turn'] as const) expect(cueFor(base, kind, get)).toEqual({ line: base.ctx })
    expect(cueFor(base, 'scene', get)).toBeNull()
  })

  it('an answer’s Say front shows who asked and what they said', () => {
    const n = { ...base, lead: { hear: base.ctx, say: question.ctx, answers: question.id } }
    expect(cueFor(n, 'say', get)).toEqual({ line: question.ctx, said: question })
    expect(cueFor(n, 'listen', get)).toEqual({ line: base.ctx })
    expect(cueFor(n, 'reply', get)).toEqual({ line: base.ctx })
  })

  it('a plain Say front shows nothing; a blank listen line shows nothing', () => {
    const n = { ...base, lead: {} }
    expect(cueFor(n, 'say', get)).toBeNull()
    expect(cueFor(n, 'listen', get)).toBeNull()
  })

  it('a question missing from the deck still shows the line', () => {
    const n = { ...base, lead: { say: '🙂 someone', answers: 'gone' } }
    expect(cueFor(n, 'say', get)).toEqual({ line: '🙂 someone', said: undefined })
  })
})

describe('situationOf', () => {
  it('who says it and where, for a phrase shown whole; nothing where it’s anybody', () => {
    expect(situationOf({ ...base, ctx: '🍽️ you, ordering', lead: {} })).toBe('🍽️ you, ordering')
    expect(situationOf({ ...base, ctx: '💬 anyone', lead: { bare: true } })).toBeUndefined()
    expect(situationOf(base), 'an older deck').toBe(base.ctx)
  })
})
