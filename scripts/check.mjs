// npm run check: everything that needs no browser. GitHub runs it on every pull request. Offline too, once Python is set up.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { buildDecks, main, testBuild } from './deck.mjs'

const at = (p) => fileURLToPath(new URL(p, import.meta.url))
const step = (what, does) => {
  console.log(`\n==> ${what}`)
  return does()
}
const command = (cwd, cmd, ...args) => () => spawnSync(cmd, args, { cwd: at(cwd), stdio: 'inherit', shell: cmd === 'npm' && process.platform === 'win32' }).status === 0

// Somebody's own list of words that must never get in here lies in the root, and git ignores it.
const never = existsSync(at('../never-public.txt')) ? ['never-public.txt'] : []

main(() => {
  // These two take a second. What they find doesn't keep the rest from running.
  const tidy = [
    step('Nothing private', command('..', 'bash', 'scripts/check-public.sh', '.', ...never)),
    step('The documents', command('..', process.execPath, 'scripts/check-docs.mjs')),
  ].every(Boolean)
  const ok = step('The phrases and drawings', () => buildDecks()) && // the app's tests read them too
    step("The build's own tests", testBuild) &&
    step('Types', command('../app', 'npm', 'run', '--silent', 'typecheck')) &&
    step("The app's tests", command('../app', 'npm', 'run', '--silent', 'test'))
  console.log(ok && tidy ? '\nAll good.' : '\nNot yet: see above.')
  return ok && tidy
})
