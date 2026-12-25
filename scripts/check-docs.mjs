// Do the documents still tell the truth about the tree? Every link and picture leads somewhere, headings included, and
// every path and npm command that stands in code marks exists, and an example from a file is what the file says. Files get renamed, and nobody clicks through all of this.
// Looks at README.md, AGENTS.md, what GitHub shows (.github/) and every document they lead to.
//
//   node scripts/check-docs.mjs
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 })
const read = (f) => readFileSync(path.join(root, f), 'utf8')

// What git knows, not what lies on this disk: a Mac finds docs/Readme.md under any spelling, GitHub and Linux don't.
const list = (...which) => (git('ls-files', '-z', ...which).stdout ?? '').split('\0').filter(Boolean)
const gone = new Set(list('--deleted'))
const files = list('--cached', '--others', '--exclude-standard').filter((f) => !gone.has(f))
if (!files.length) {
  console.error('check-docs needs git, and a copy made with git clone.')
  process.exit(1)
}
const folders = new Set(['.'])
for (const f of files) for (let dir = path.posix.dirname(f); !folders.has(dir); dir = path.posix.dirname(dir)) folders.add(dir)
const known = new Set(files)
const exists = (f) => known.has(f) || folders.has(f.replace(/\/$/, ''))
const inFolder = (dir) => (dir === '.' ? files : files.filter((f) => f.startsWith(`${dir.replace(/\/$/, '')}/`)))
/** Made by a build or kept on one computer (app/content/, server.env): not in every copy, and git's ignore list says so. */
const ignored = (f) => [f.replace(/\/$/, ''), `${f}/`].some((p) => git('check-ignore', '-q', p).status === 0) // .venv/ in the list means only a folder

const withoutCode = (text) => text.replace(/^ *```[^]*?^ *```/gm, '').replace(/`[^`\n]*`/g, '')

/** The anchors GitHub gives the headings: "Who decides?" → who-decides, the second one of a name gets -1. */
function anchors(text) {
  const seen = new Map()
  return [...text.replace(/^ *```[^]*?^ *```/gm, '').matchAll(/^#+ +(.+?) *$/gm)].map(([, title]) => {
    const words = title.replace(/\]\([^)]*\)/g, '').toLowerCase().replace(/[^\p{L}\p{M}\p{N} _-]/gu, '').replaceAll(' ', '-')
    const n = seen.get(words) ?? 0
    seen.set(words, n + 1)
    return n ? `${words}-${n}` : words
  })
}

/** This repository's own pages on GitHub (the issue forms can't link any other way). */
const { repository } = JSON.parse(read('package.json'))
const ours = `${repository?.url ?? repository ?? 'https://github.com/?'}/blob/main/`.replace(/^git\+/, '').replace('.git/', '/')

/** Where the links of a document lead: { link, file, anchor }. */
function links(doc, text) {
  const all = [...withoutCode(text).matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)].map((m) => m[1] ?? m[2])
  return all.flatMap((link) => {
    const own = link.startsWith(ours)
    if (!own && /^[a-z]+:/.test(link)) return []
    const [file, anchor] = decodeURI(own ? link.slice(ours.length) : link).split('#')
    return [{ link, file: file ? path.posix.join(own ? '.' : path.posix.dirname(doc), file) : doc, anchor }]
  })
}

/** The paths that stand in code marks. One counts when its first folder is there, seen from the document or a folder above. */
function brokenPaths(doc, code) {
  return code.split(/[\s"'()[\],;|=]+/).flatMap((word) => {
    const p = word.replace(/[.:]+$/, '').replace(/:\d[\d-]*$/, '').replace(/^\.\//, '')
    if (!/^[.\w]+\/[\w./-]*$/.test(p) || p.includes('..') || /\bNN\b/.test(p)) return []
    const from = []
    for (let dir = path.posix.dirname(doc); ; dir = path.posix.dirname(dir)) {
      if (folders.has(path.posix.join(dir, p.split('/')[0]))) from.push(path.posix.join(dir, p))
      if (dir === '.') break
    }
    return from.length && !from.some((f) => exists(f) || ignored(f)) ? [word] : []
  })
}

/** "From [a file](its path):" and a block: its lines, without the remarks, stand in that file just like this. */
const oldExamples = (doc, text) =>
  [...text.matchAll(/^From \[[^\]]+\]\(([^)]+)\):\n\n```\w*\n([^]*?)^```/gm)].flatMap(([, file, block]) => {
    const f = path.posix.join(path.posix.dirname(doc), file)
    return known.has(f) && !read(f).includes(block.replace(/ +# .*$/gm, '')) ? [file] : []
  })

const scripts = new Set(['package.json', 'app/package.json'].filter(exists).flatMap((f) => Object.keys(JSON.parse(read(f)).scripts ?? {})))
const unknownCommands = (code) =>
  [...code.matchAll(/\bnpm (?:run ([\w:-]+)|(start|test)\b)/g)].filter((m) => !scripts.has(m[1] ?? m[2])).map((m) => m[0])

const wrong = []
const docs = ['README.md', 'AGENTS.md', ...inFolder('.github').filter((f) => /\.(md|yml)$/.test(f) && !f.includes('workflows/'))].filter(exists)
for (const doc of docs) { // grows on the way
  const text = read(doc)
  for (const { link, file, anchor } of links(doc, text)) {
    if (!exists(file)) wrong.push(`${doc}: ${link} leads nowhere`)
    else if (anchor && file.endsWith('.md') && !anchors(read(file)).includes(anchor)) wrong.push(`${doc}: ${link}: no such heading`)
    else for (const f of known.has(file) ? [file] : inFolder(file)) if (f.endsWith('.md') && !docs.includes(f)) docs.push(f)
  }
  if (!doc.endsWith('.md')) continue
  for (const f of oldExamples(doc, text)) wrong.push(`${doc}: the example isn't what ${f} says today`)
  const code = [...text.matchAll(/^ *```[^]*?^ *```|`[^`\n]+`/gm)].map((m) => m[0].replaceAll('`', ''))
  for (const c of code) {
    for (const p of brokenPaths(doc, c)) wrong.push(`${doc}: there is no ${p}`)
    for (const n of unknownCommands(c)) wrong.push(`${doc}: there is no "${n}"`)
  }
}
console.log(wrong.length ? [...new Set(wrong)].join('\n') : `${docs.length} documents: every link, path and command is right.`)
process.exitCode = wrong.length ? 1 : 0
