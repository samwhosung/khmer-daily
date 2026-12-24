// How the search reads English: as words, however they're written.

/** Lowercase, strip accents and apostrophes. */
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’ʼ`]/g, '')

/** "15,000" is one word, and so is "2.50" (as 2p50: the point would split it). */
const joinNumbers = (s: string) => s.replace(/(\d),(?=\d{3})/g, '$1').replace(/(\d)\.(?=\d)/g, '$1p')

export const words = (s: string) => fold(joinNumbers(s)).split(/[^\p{L}\p{N}]+/u).filter(Boolean)

export const romanTokens = (s: string) =>
  fold(s)
    .split(/[^\p{L}\p{N}-]+/u)
    .filter(Boolean)
    .flatMap((w) => (w.includes('-') ? [w.replace(/-/g, ''), ...w.split('-').filter(Boolean)] : [w]))

/** What people type for the words the deck writes out. Without the apostrophe only where it can't be another word ("ill", "well"). */
const WRITTEN: Record<string, string> = {
  im: 'i am', ive: 'i have', dont: 'do not', doesnt: 'does not', didnt: 'did not', cant: 'can not', cannot: 'can not', wont: 'will not',
  isnt: 'is not', arent: 'are not', wasnt: 'was not', couldnt: 'could not', wouldnt: 'would not', shouldnt: 'should not', havent: 'have not', hasnt: 'has not',
  whats: 'what is', wheres: 'where is', whos: 'who is', hows: 'how is', whens: 'when is', whys: 'why is', thats: 'that is', theres: 'there is', heres: 'here is',
  youre: 'you are', youve: 'you have', theyre: 'they are', its: 'it is', lets: 'let us',
  u: 'you', ur: 'your', r: 'are', pls: 'please', plz: 'please', thx: 'thank you', ty: 'thank you', thanks: 'thank you', ok: 'ok', okay: 'ok', wanna: 'want to', gonna: 'going to',
  gotta: 'have to', gimme: 'give me', lemme: 'let me', tmrw: 'tomorrow', tonite: 'tonight', gf: 'girlfriend', bf: 'boyfriend', mum: 'mom', colour: 'color', favourite: 'favorite', neighbour: 'neighbor',
} // prettier-ignore
const ENDINGS: [RegExp, string][] = [[/n['’]t\b/g, ' not'], [/['’]m\b/g, ' am'], [/['’]re\b/g, ' are'], [/['’]ll\b/g, ' will'], [/['’]ve\b/g, ' have'], [/['’]d\b/g, ' would']] // prettier-ignore

/** "PM me the price", "I will pm you": a message, and not the pm of "5 pm". */
const isMessage = (list: string[], i: number) => list[i] === 'pm' && !/^\d/.test(list[i - 1] ?? '') && /^(?:me|us|you|u)$/.test(list[i + 1] ?? '')

/** English with its short forms written out, so "where is" and "where's", "dont" and "don't" meet. */
export function plainEnglish(s: string): string[] {
  const long = ENDINGS.reduce((t, [short, full]) => t.replace(short, full), s.toLowerCase().replace(/\bcan['’]t\b/g, 'can not').replace(/\bwon['’]t\b/g, 'will not').replace(/\bid (?=like|love)/g, 'i would '))
  const list = words(long)
  return list.flatMap((w, i) => (Object.hasOwn(WRITTEN, w) ? WRITTEN[w].split(' ') : isMessage(list, i) ? ['message'] : [w]))
}

/** Words that say little about which phrase he wants: left out of the matching unless there's nothing else. */
const FILLER = new Set('a an and the is are am be do does did it please to of some just'.split(' '))
const ASKING = /^(?:(?:can|could|may) (?:i|we|you) (?:please )?(?:have|get|give me)|i (?:would|will) (?:like|have)|do you have|give me) (?=.)/

export function telling(english: string[]): string[] {
  const asked = english.join(' ').replace(ASKING, '').split(' ')
  const kept = asked.filter((w) => !FILLER.has(w))
  return kept.length ? kept : asked
}

/** How many or which: "one beer" and "two coffees" ask for a beer, a coffee. */
const COUNTS = /^(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|another)$/

/** ...but in "one night" and "one more" the number matters. */
const COUNTED = /^(?:more|time|minute|hour|day|night|week|month|year)s?$/

/** The same without a number in front, if there's one with a thing behind it. */
export const uncounted = (list: string[]): string[] | undefined => (list.length > 1 && COUNTS.test(list[0]) && !COUNTED.test(list[1]) ? list.slice(1) : undefined)

const SMALL = 'one two three four five six seven eight nine ten eleven twelve'.split(' ')
const TOWNS_KHMER = /ភ្នំពេញ|សៀមរាប|កំពត|កែប|បាត់ដំបង|(?:ក្រុង)?ព្រះសីហនុ|កំពង់(?:ចាម|ធំ|ស្ពឺ|ឆ្នាំង|សោម)|តាកែវ|តាខ្មៅ|ក្រចេះ|ពោធិ៍សាត់|ប៉ៃលិន|ប៉ោយប៉ែត|បន្ទាយមានជ័យ|កោះកុង|ព្រៃវែង|ស្វាយរៀង|ស្ទឹងត្រែង|មណ្ឌលគិរី|រតនគិរី/g
const TOWNS =
  /\b(?:(?:to|in|from) )?(?:phnom ?penh|pp|siem ?reap|kampot|kep|battambang|sihanouk ?ville|k[ao]mpong ?(?:cham|thom|speu|chhnang|som)|takeo|ta ?khmao|kratie|pursat|pailin|poi ?pet|banteay meanchey|koh ?kong|prey ?veng|svay ?rieng|stung ?treng|mondul ?kiri|ratanak ?kiri|ratanakiri)\b/gi

export const namesTown = (raw: string) => raw.search(TOWNS_KHMER) >= 0 || raw.search(TOWNS) >= 0

/**
 * A customer's message as the phrases may have it: "how much for 2" is "how much for two", "Can you send it to
 * Kampot?" is said of Siem Reap, and "size 38" is about sizes.
 */
export function otherWays(raw: string): string[] {
  const inWords = raw.replace(/(^|\s)(\d\d?)(?=[\s?!.,]|$)/g, (all, before: string, n: string) => (SMALL[Number(n) - 1] ? before + SMALL[Number(n) - 1] : all))
  const bare = raw.replace(TOWNS_KHMER, ' ').replace(TOWNS, ' ').replace(/[០-៩]+|(?:^|\s)\d+(?=[\s?!.,]|$)/g, ' ').trim()
  if (!bare) return []
  const elsewhere = raw.replace(TOWNS_KHMER, 'សៀមរាប').replace(TOWNS, (town) => town.replace(/^(to |in |from |).*/i, '$1Siem Reap'))
  return [inWords, elsewhere, bare].filter((way) => way !== raw)
}

/** Who it's about: "he can't breathe" is looked up as "can't breathe", too. */
export const nobody = (text: string) => text.replace(/^(?:i|he|she|they) (?=.)/, '')

export const letters = (list: string[]) => list.reduce((n, w) => n + w.length, 0)
