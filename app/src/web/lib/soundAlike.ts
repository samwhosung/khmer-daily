// "Sounds like": how close two romanizations are to an English speaker's ear, so "som to" finds
// som toh and "orkun" finds aw-kun. Pure functions over text; lib/search.ts ranks with them.
//
// Text becomes a short row of sounds: letters an English speaker mixes up share one sound (kh/k/g,
// th/t/d, ph/p/b, ch/j), a run of vowel letters is a single vowel, and h or r closing a syllable is
// silent. Then a weighted edit distance: the consonants carry the word, the vowel is mostly a guess.

const SOUNDS = [
  ...['k', 't', 'p', 'c', 's', 'm', 'n', 'ng', 'ny', 'l', 'r', 'v', 'y', 'h'],
  's.', // an s closing a word: older spellings write the final breath that way ("nas" for nah)
  ...['a', 'e', 'i', 'o', 'u', 'ai', 'ao'],
] as const
type Sound = (typeof SOUNDS)[number]
const N = SOUNDS.length
const code = (s: Sound) => SOUNDS.indexOf(s)
const FIRST_VOWEL = code('a')

/** What it costs to add or leave out a sound. The rest cost 0.9. */
const LOOSE: Partial<Record<Sound, number>> = { r: 0.45, h: 0.25, 's.': 0.1, y: 0.4, v: 0.5, a: 0.3, e: 0.3, i: 0.3, o: 0.3, u: 0.3, ai: 0.35, ao: 0.35 }
const GAP = Float64Array.from(SOUNDS, (s) => LOOSE[s] ?? 0.9)

/** Sounds that are easily taken for each other. Any other two consonants cost 1, any other two vowels 0.25. */
const NEAR: [Sound, Sound, number][] = [
  ...([['e', 'i'], ['o', 'u'], ['a', 'o'], ['e', 'ai'], ['i', 'ai'], ['a', 'ai'], ['o', 'ao'], ['u', 'ao'], ['a', 'ao']] as [Sound, Sound][]).map(
    ([a, b]): [Sound, Sound, number] => [a, b, 0.1],
  ),
  ...([['r', 'l', 0.4], ['n', 'ny', 0.25], ['n', 'ng', 0.25], ['ng', 'ny', 0.3], ['m', 'n', 0.5], ['m', 'ng', 0.7]] as [Sound, Sound, number][]),
  ...([['c', 's', 0.5], ['c', 't', 0.5], ['t', 'k', 0.7], ['p', 'v', 0.6], ['k', 'h', 0.6], ['y', 'ny', 0.4], ['s', 's.', 0]] as [Sound, Sound, number][]),
]
const SWAP = new Float64Array(N * N)
for (let a = 0; a < N; a++)
  for (let b = 0; b < N; b++) SWAP[a * N + b] = a === b ? 0 : a >= FIRST_VOWEL && b >= FIRST_VOWEL ? 0.25 : a >= FIRST_VOWEL || b >= FIRST_VOWEL ? 1.2 : 1
for (const [a, b, cost] of NEAR) SWAP[code(a) * N + code(b)] = SWAP[code(b) * N + code(a)] = cost

/** Letter groups to sounds, longest first; single letters below. */
const GROUPS: [string, Sound][] = [
  ['tch', 'c'], ['kh', 'k'], ['gh', 'k'], ['ck', 'k'], ['th', 't'], ['dh', 't'], ['ph', 'p'], ['bh', 'p'], ['ch', 'c'], ['tj', 'c'], ['dj', 'c'], ['sh', 's'],
  ['ng', 'ng'], ['nh', 'ny'], ['gn', 'ny'],
] // prettier-ignore
const LETTERS: Record<string, Sound> = { k: 'k', g: 'k', q: 'k', c: 'k', t: 't', d: 't', p: 'p', b: 'p', f: 'p', j: 'c', s: 's', z: 's', x: 's', m: 'm', n: 'n', l: 'l', r: 'r', v: 'v', w: 'v', y: 'y', h: 'h' } // prettier-ignore

/** One vowel sound for a run of vowel letters: "eay" and "y" glide up, "ow" and "ov" close, else its first letter. */
function vowel(run: string): Sound {
  if (/^(a|e|u)e*[yi]|^y|^ie?gh?$|^eye/.test(run) && !/^ee/.test(run)) return run === 'ei' || run === 'ey' ? 'e' : 'ai'
  if (/^ee|^ie|^ea/.test(run)) return 'i'
  if (/^oo|^ou$/.test(run)) return run === 'ou' ? 'ao' : 'u'
  if (/^(a|o)[uowv]/.test(run)) return run === 'aw' ? 'o' : 'ao'
  return run[0] as Sound
}

export interface Sounds {
  codes: Uint8Array
  /** starts[i]: a word begins at sound i. starts[length] is 1 too, so it also says where words end. */
  starts: Uint8Array
}

const isVowel = (ch: string | undefined) => !!ch && 'aeiou'.includes(ch)

/** The sounds of romanized text. Hyphens and apostrophes don't matter; spaces only mark where words begin. */
export function soundsOf(text: string): Sounds {
  const codes: number[] = []
  const starts: number[] = []
  const plain = text
    .normalize('NFD')
    .replace(/[\p{M}'’ʼ`]/gu, '')
    .toLowerCase()
  for (const word of plain.split(/[^a-z-]+/)) {
    let start = codes.length
    for (const part of word.split('-')) {
      let before = -1 // the last sound of this syllable group, to drop doubled ones
      const push = (s: Sound) => {
        const c = code(s)
        if (c === before && c < FIRST_VOWEL) return
        starts.push(codes.length === start ? 1 : 0)
        codes.push((before = c))
      }
      for (let i = 0; i < part.length; ) {
        const ch = part[i]
        if (isVowel(ch) || (ch === 'y' && !isVowel(part[i + 1]))) {
          let end = i + 1
          // y, w and v close a vowel ("bay", "now", "tov") unless they open the next one ("ayu").
          while (end < part.length && (isVowel(part[end]) || ('ywv'.includes(part[end]) && !isVowel(part[end + 1])))) end++
          push(vowel(part.slice(i, end)))
          // h and r after a vowel are silent, unless a vowel follows.
          while ('hr'.includes(part[end] ?? '-') && !isVowel(part[end + 1])) end++
          i = end
          continue
        }
        const group = GROUPS.find(([g]) => part.startsWith(g, i))
        if (group) push(group[1])
        else if (ch === 's' && i > 0 && i === part.length - 1) push('s.')
        else if (ch === 'n' && part[i + 1] === 'y' && isVowel(part[i + 2])) {
          push('ny')
          i++
        } else push(ch === 'c' && 'eiy'.includes(part[i + 1] ?? '-') ? 's' : LETTERS[ch])
        i += group ? group[0].length : 1
      }
    }
    start = codes.length
  }
  starts.push(1)
  return { codes: Uint8Array.from(codes), starts: Uint8Array.from(starts) }
}

let prev = new Float64Array(64)
let next = new Float64Array(64)

/**
 * How far the typed sounds are from the closest stretch of the phrase: 0 is the same, about 0.3
 * still plausible, more is something else. Skipping words before the stretch costs a little, and so
 * does everything after it, so the phrase that is just that comes first. `limit` stops early.
 */
export function soundDistance(typed: Sounds, phrase: Sounds, limit = 1): number {
  const q = typed.codes
  const p = phrase.codes
  const m = q.length
  const n = p.length
  if (!m || !n) return 1
  if (prev.length <= n) {
    prev = new Float64Array(n * 2 + 1)
    next = new Float64Array(n * 2 + 1)
  }
  let weight = 0
  for (let i = 0; i < m; i++) weight += q[i] >= FIRST_VOWEL ? 0.5 : 1
  const worst = limit * weight

  let skipped = 0
  prev[0] = 0
  for (let j = 1; j <= n; j++) {
    if (phrase.starts[j]) skipped += 0.12
    prev[j] = Math.min(prev[j - 1] + GAP[p[j - 1]], phrase.starts[j] ? skipped : Infinity)
  }
  for (let i = 1; i <= m; i++) {
    const c = q[i - 1]
    const drop = GAP[c]
    let best = (next[0] = prev[0] + drop)
    for (let j = 1; j <= n; j++) {
      const v = Math.min(prev[j - 1] + SWAP[c * N + p[j - 1]], prev[j] + drop, next[j - 1] + GAP[p[j - 1]])
      next[j] = v
      if (v < best) best = v
    }
    if (best > worst) return 1
    ;[prev, next] = [next, prev]
  }
  let total = Infinity
  for (let j = 1; j <= n; j++) {
    // Ending inside a word: he may still be typing it.
    const rest = Math.min(0.5, 0.04 * (n - j)) + (phrase.starts[j] ? 0 : 0.2)
    total = Math.min(total, prev[j] + rest)
  }
  return total / weight
}
