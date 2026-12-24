import { describe, expect, it } from 'vitest'
import type { Segment } from '@shared/content'
import { textAt } from '@web/components/RomanText'

describe('a note’s text between two words one can tap', () => {
  const word: Segment = { km: 'ទេ', r: 'te', audio: 'te.mp3' }
  const pieces = (...segments: Segment[]) => segments.map((_, i) => textAt(segments, i))

  it('gives the word before it what closes, and the word after it what opens', () => {
    expect(pieces(word, { t: ', is the opposite of (' }, word, { t: ').' })).toEqual([
      ['', '', ''],
      [',', ' is the opposite of ', '('],
      ['', '', ''],
      [').', '', ''],
    ])
  })

  it('keeps a Khmer full stop with its word too', () => {
    expect(pieces(word, { t: '។ បន្ទាប់មក ' }, word, { t: 'ៗ' })).toEqual([
      ['', '', ''],
      ['។', ' បន្ទាប់មក ', ''],
      ['', '', ''],
      ['ៗ', '', ''],
    ])
  })

  it('never takes the same letter twice, and leaves text alone that touches no word', () => {
    expect(pieces(word, { t: '”' }, word)[1]).toEqual(['”', '', ''])
    expect(pieces({ t: '(Only among friends.)' })).toEqual([['', '(Only among friends.)', '']])
    expect(pieces({ t: 'Say “' }, word, { t: '” to' })).toEqual([
      ['', 'Say ', '“'],
      ['', '', ''],
      ['”', ' to', ''],
    ])
  })
})
