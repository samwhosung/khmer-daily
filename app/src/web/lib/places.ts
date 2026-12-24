// The set for one occasion, and the theme or the heading inside one, that is called what he typed:
// "pharmacy", "karaoke", "wedding". A set has search words, too ("angry guest"). The search shows
// each as one row above the phrases.
import type { Deck, Pack, Theme } from '@shared/content'
import { KHMER, oneSpelling } from './khmerText'
import { plainEnglish } from './searchText'

export interface Place {
  label: string
  theme?: Theme
  /** With `theme`: the heading inside it. */
  group?: string
  pack?: Pack
}

/** Words that don't say what it's about: "At the pharmacy" is "pharmacy", "Getting a haircut" is "haircut". */
const SMALL = new Set('a an the at in on to of for with my your their is are do you i getting seeing somebody some about'.split(' '))

/** An English name for comparing: its telling words, "Weddings" and "wedding" alike. */
const plainName = (s: string) =>
  plainEnglish(s)
    .filter((w) => !SMALL.has(w))
    .map((w) => (w.length > 3 && !w.endsWith('ss') ? w.replace(/s$/, '') : w))
    .join(' ')

interface Named extends Place {
  /** All of it, and what it's made of: "Clinic and pharmacy" is "clinic" too. */
  whole: string
  parts: string[]
  /** A set's search words. */
  find: string[]
}

const named = (place: Place): Named => {
  const { label } = place
  const find = (place.pack?.find ?? '').split(',').map((t) => (KHMER.test(t) ? oneSpelling(t) : plainName(t))).filter(Boolean)
  // ឬអត់ ("or not") isn't something of its own.
  if (KHMER.test(label)) return { ...place, whole: oneSpelling(label), parts: label.split(/ និង| ឬ/).map(oneSpelling).filter((p) => p && p !== 'អត់'), find }
  return { ...place, whole: plainName(label), parts: label.split(/,|&| and | or /).map(plainName).filter(Boolean), find }
}

const cache = new WeakMap<Deck, Named[]>()

function placesOf(deck: Deck): Named[] {
  let list = cache.get(deck)
  if (list) return list
  // With the 18+ switch off, a heading can have nothing under it.
  const used = new Set(deck.notes.map((n) => `${n.theme}\n${n.group ?? ''}`))
  // Conversations last: the same names there say who's talking, not what to say.
  const themes = [...deck.themes].sort((a, b) => Number(a.id === 'talk') - Number(b.id === 'talk'))
  list = [
    ...themes.map((theme) => ({ label: theme.label, theme })),
    ...(deck.packs ?? []).map((pack) => ({ label: pack.title, pack })),
    ...themes.flatMap((theme) => (theme.groups ?? []).filter((g) => used.has(`${theme.id}\n${g}`)).map((group) => ({ label: group, theme, group }))),
  ].map(named)
  cache.set(deck, list)
  return list
}

/** In Khmer, what he typed and the name can be this much of each other: ប្រាសាទ and សំណួរនៅប្រាសាទ, កក់បន្ទប់តាមទូរស័ព្ទ and កក់បន្ទប់. */
const MOST = 0.4
/** ...but a short name is often only the start of another word: ទឹកកក (ice) isn't about ទឹក (water). */
const A_WORD = 5

/** The set, then the theme or heading called that: by its whole name, a set's search words, else by a part of it. `phrase`: a phrase already says just that, so a heading would only be in the way ("How much?"). */
export function findPlaces(deck: Deck, query: string, phrase: boolean): Place[] {
  const khmer = KHMER.test(query)
  const q = khmer ? oneSpelling(query) : plainName(query)
  if (q.length < 2) return []
  const fits = (p: Named) => {
    if (p.whole === q) return 3
    if (p.find.includes(q)) return 2
    if (p.parts.includes(q)) return 2
    if (!khmer) return 0
    const share = (t: string) => (t.startsWith(q) || t.endsWith(q) ? q.length / t.length : t.length >= A_WORD && q.startsWith(t) ? t.length / q.length : 0)
    return Math.max(0, ...[...p.parts, ...p.find].map(share).filter((x) => x >= MOST))
  }
  const best = (places: Named[]) => {
    let place: Named | undefined
    let fit = 0
    for (const p of places) if (fits(p) > fit) [place, fit] = [p, fits(p)]
    return { place, fit }
  }
  const all = placesOf(deck)
  const set = best(all.filter((p) => p.pack))
  const list = best(all.filter((p) => !p.pack && !(p.group && phrase)))
  // Both only when both are really called that.
  const found = Math.min(set.fit, list.fit) >= 2 ? [set, list] : [set.fit > list.fit ? set : list]
  return found.flatMap(({ place }) => {
    if (!place) return []
    const { label, theme, group, pack } = place
    return { label, ...(theme && { theme }), ...(group && { group }), ...(pack && { pack }) }
  })
}
