// The link that /help made for this browser (server/routes/help.ts), and whether they gave a name for the
// thank-you list, and how many phrases they have helped with. Kept beside the app's own storage: whoever helps here isn't a learner.
const KEY = 'kd-help'
const NAMED = 'kd-help-named'
const HELPED = 'kd-help-count'

/** Where the storage is blocked: good until the page is closed. */
let here: string | null = null
let count = 0

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // only for this visit then
  }
}

export const helperToken = () => read(KEY) ?? here
export function keepHelper(token: string) {
  here = token
  write(KEY, token)
}
export const hasNamed = () => read(NAMED) === '1'
export const markNamed = () => write(NAMED, '1')
/** What /help's first screen says to who comes back; it asks the server nothing about them. */
export const helpedWith = () => Number(read(HELPED)) || count
export function keepHelped(n: number) {
  count = n
  write(HELPED, String(n))
}
