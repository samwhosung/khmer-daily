import { describe, expect, it } from 'vitest'
import type { Note } from '../../src/shared/content'
import { taskOf } from '../../src/web/components/study/TaskHead'
import cards from '../../src/web/lib/i18n/cards'

// What the head of a card asks (decisions/0024).
const line = (you: boolean, cue?: string) => ({ r: 'x', en: 'x', km: 'x', who: 'x', you, cue, audio: 'a', audioSlow: 'a' })
const note = (lines?: unknown[]) => ({ id: 'n', dir: 'LS', lines }) as unknown as Note

describe('taskOf', () => {
  it('a phrase asks by its kind, a conversation what is going on', () => {
    for (const kind of ['listen', 'say', 'reply', 'scene'] as const) expect(taskOf(note(), kind)).toBe(kind)
    expect(taskOf(note([line(false)]), 'listen')).toBe('talk')
  })

  it('in his part it follows the conversation: they talk, his words or exactly these, his line', () => {
    const talk = note([line(false), line(true, 'Ask the price.'), line(false), line(true)])
    expect(taskOf(talk, 'turn')).toBe('theirTurn')
    expect(taskOf(talk, 'turn', { mode: 'playing', at: 0, to: 1 })).toBe('theirTurn')
    expect(taskOf(talk, 'turn', { mode: 'yours', at: 1 })).toBe('turn')
    expect(taskOf(talk, 'turn', { mode: 'model', at: 1 })).toBe('turnShown')
    expect(taskOf(talk, 'turn', { mode: 'yours', at: 3 })).toBe('turnSay')
    expect(taskOf(talk, 'turn', { mode: 'done' })).toBe('turn')
    expect(taskOf(note([line(true, 'Say hello.'), line(false)]), 'turn')).toBe('turn')
    // Opened again where he left it.
    expect(taskOf(talk, 'turn', { mode: 'idle', at: 2 })).toBe('theirTurn')
    // Their last words promise him no other turn.
    const theyEnd = note([line(true), line(false), line(false)])
    expect(taskOf(theyEnd, 'turn', { mode: 'playing', at: 1, to: 3 })).toBe('turnEnd')
    expect(taskOf(theyEnd, 'turn', { mode: 'idle', at: 1 })).toBe('turnEnd')
  })

  it('no two kinds read alike, in both languages', () => {
    for (const { tasks } of [cards.en, cards.km]) {
      const heads = [tasks.listen, tasks.talk, tasks.say, tasks.reply, tasks.scene, tasks.theirTurn, tasks.turnEnd, tasks.turn, tasks.turnSay].map((t) => `${t.verb} ${t.line}`)
      expect(new Set(heads).size).toBe(heads.length)
      expect(new Set([tasks.listen, tasks.say, tasks.reply, tasks.scene, tasks.turn].map((t) => t.verb)).size).toBe(5)
    }
  })
})
