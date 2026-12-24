import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

describe('where drawings appear (decisions/0011)', () => {
  // A drawing shows the meaning, so a screen that asks for the meaning must never have one.
  const root = path.join(import.meta.dirname, '../../src/web')
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx'))
  const uses = (f: string) => /<Art\b/.test(readFileSync(path.join(root, f), 'utf8'))
  /** The source of one exported component, up to the next one. */
  const component = (file: string, name: string) => {
    const s = readFileSync(path.join(root, file), 'utf8')
    const from = s.indexOf(`function ${name}(`)
    expect(from, `${name} in ${file}`).toBeGreaterThan(0)
    const next = s.slice(from + 1).search(/\n(export )?(const|function) /)
    return next < 0 ? s.slice(from) : s.slice(from, from + 1 + next)
  }

  it.each([
    ['components/study/CardFaces.tsx', 'ListenFront'],
    ['components/study/PracticeFaces.tsx', 'ReplyFront'],
    ['components/study/PracticeFaces.tsx', 'SceneFront'],
    ['components/study/TurnFront.tsx', 'TurnFront'],
    ['components/Dialogue.tsx', 'DialogueFront'],
    ['routes/play/WarmUp.tsx', 'Question'],
    ['routes/play/Comebacks.tsx', 'Front'],
    ['routes/play/Mix.tsx', 'Front'],
  ])('%s: %s has none', (file, name) => {
    expect(component(file, name)).not.toMatch(/<Art\b/)
  })

  it('the cue, the flag sheet, the level check and the drills have none', () => {
    const asking = files.filter((f) => /CardCue|FlagSheet|[Ll]evel|[Dd]rill|sounds\//.test(f))
    expect(asking.length).toBeGreaterThan(4)
    expect(asking.filter(uses)).toEqual([])
  })
})
