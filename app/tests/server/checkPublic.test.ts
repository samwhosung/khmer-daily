// @vitest-environment node
// scripts/check-public.sh: what would be private in a public repository, planted in one of its own.
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'

vi.setConfig({ testTimeout: 60_000 })

const SCRIPT = fileURLToPath(new URL('../../../scripts/check-public.sh', import.meta.url))
const SERVER = ['root', '198.51.100.7'].join('@') // in pieces, or the check finds them in here

function check(files: Record<string, string>, words?: string) {
  const root = mkdtempSync(path.join(tmpdir(), 'kd-public-'))
  for (const [f, text] of Object.entries({ 'README.md': 'Hello. Write to you@example.com, or log in: ssh root@203.0.113.10', ...files })) {
    mkdirSync(path.dirname(path.join(root, f)), { recursive: true })
    writeFileSync(path.join(root, f), text)
  }
  execFileSync('git', ['init', '-q'], { cwd: root })
  execFileSync('git', ['add', '--all', '--force'], { cwd: root })
  if (words !== undefined) writeFileSync(path.join(root, 'never-public.txt'), words)
  const r = spawnSync('bash', [SCRIPT, root, ...(words === undefined ? [] : ['never-public.txt'])], { encoding: 'utf8' })
  return { code: r.status, out: r.stdout + r.stderr }
}

describe('nothing private in the public tree', () => {
  it('is quiet about examples and the tests’ own tone', () => {
    expect(check({ 'app/tests/fixtures/sound.mp3': 'x' })).toEqual({ code: 0, out: 'nothing personal found\n' })
  })

  it.each([
    ['a login on a server', { 'docs/a.md': `ssh ${SERVER}` }, 'docs/a.md:1'],
    ['a folder on a computer', { 'a.ts': ['', 'Users', 'dara', 'khmer'].join('/') }, 'a.ts:1'],
    ['somebody’s address', { 'a.md': ['dara', 'some-mail.com'].join('@') }, 'a.md:1'],
    ['a sound with a Khmer name', { 'deck/សំឡេង.mp3': 'x' }, 'deck/សំឡេង.mp3'],
    ['a recording', { 'deck/recorded/manifest.json': '{}' }, 'deck/recorded/manifest.json'],
    ['a database', { 'copy.db': 'x' }, 'copy.db'],
    ['the settings of a server', { 'app/deploy/server.env': 'x' }, 'app/deploy/server.env'],
  ])('finds %s', (_, files, where) => {
    const { code, out } = check(files as Record<string, string>)
    expect(out).toContain(where)
    expect(code).toBe(1)
  })

  it('finds words of a list of one’s own, in big and small letters, the last line too', () => {
    const found = check({ 'a.md': 'Greetings from PINEAPPLE street' }, '# mine\n\nbanana\npineapple')
    expect(found.out).toContain('a.md:1')
    expect(found.code).toBe(1)
  })

  it('says so when it can’t look, and never that all is well', () => {
    expect(check({}, 'half a (pattern').code).toBe(2)
  })
})
