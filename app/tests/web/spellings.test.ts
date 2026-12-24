import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SPELLINGS } from '@web/components/intro/spellings'

// The guide's short table ("Reading the spelling") once said eu is "uh" where Sounds says "oo" with flat lips. Both come from deck/.
const read = (file: string) => readFileSync(new URL(`../../../deck/khmer/${file}`, import.meta.url), 'utf8')
/** One Sounds guide as it's written, up to its steps, and its trick. */
const guide = (id: string) => {
  const text = read('sounds.yaml').split(/^- id: /m).find((g) => g.startsWith(`${id}\n`)) ?? ''
  return `${text.split(/^ {2}steps:/m)[0]} ${text.split(/^ {2}trick:/m)[1]?.split(/^ {2}check:/m)[0]}`.replace(/\s+/g, ' ')
}
const anchors = (like: string) => [...like.replace(/[[\]]/g, '').matchAll(/“([^”]+)”/g)].map((m) => m[1])

describe('the spelling guide', () => {
  const taught = SPELLINGS.filter((s) => s.sound)
  it.each(taught.map((s) => [s.r, s.sound!, anchors(s.like)] as const))('%s is explained as Sounds explains it (%s)', (_, sound, words) => {
    for (const w of words) expect(guide(sound)).toContain(`"${w}"`)
  })

  it('says what the table in deck/khmer/STYLE.md says', () => {
    const table = read('STYLE.md')
    for (const { r, like } of SPELLINGS.filter((s) => ['ae', 'eu', 'ov'].includes(s.r)))
      for (const w of anchors(like)) expect(table.split('\n').find((l) => l.startsWith(`| ${r} |`))).toContain(`"${w}"`)
  })

  it('says what the web pages and the printed book say', () => {
    const source = readFileSync(new URL('../../../deck/publish/phrasebook.py', import.meta.url), 'utf8')
    const book = /^SPELLING = \[\n([\s\S]*?)^\]/m.exec(source)![1]
    const theirs = new Map([...book.matchAll(/\("([^"]+)", "([^"]+)"\)/g)].flatMap(([, letters, says]) => letters.split(', ').map((r) => [r.replace('’', "'"), says] as const)))
    // There an example can follow after a colon; here it stands beside it.
    for (const { r, like } of SPELLINGS) expect(theirs.get(r)?.replace(/: \S+$/, ''), r).toBe(like.replace(/[[\]]/g, ''))
  })
})
