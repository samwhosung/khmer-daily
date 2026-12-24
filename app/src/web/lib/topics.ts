// "What do you need Khmer for?" (decisions/0017): the topics on offer, and which themes and sets belong
// to a topic he hasn't picked. The order of the phrases is lib/plan.ts.
import type { Deck, Pack, Theme, Topic } from '@shared/content'

/** The topics this deck lets him pick from. None: nothing about topics shows anywhere (an older deck). */
export const topicsOf = (deck: Pick<Deck, 'topics'> | null | undefined): Topic[] => deck?.topics ?? []

/** His topics as the deck knows them, in its order. One that's gone from the deck is left out. */
export const pickedTopics = (deck: Pick<Deck, 'topics'>, topics: readonly string[] | undefined): Topic[] =>
  topicsOf(deck).filter((t) => topics?.includes(t.id))

/** Whether something of this topic is for him: for everyone, or a topic he picked. Never asked: all of it. */
export const isForHim = (topic: string | undefined, topics: readonly string[] | undefined): boolean => !topic || !topics || topics.includes(topic)

/** 'his': of a topic he picked. 'everyone': for anybody. 'other': of a topic he didn't pick. */
type Whose = 'his' | 'everyone' | 'other'

const themeShares = new WeakMap<Deck, Map<string, Map<string, number>>>()

/** What share of a theme's phrases belongs to each topic ('': to everyone). */
function sharesOf(deck: Deck, theme: string): ReadonlyMap<string, number> {
  let of = themeShares.get(deck)
  if (!of) {
    const totals = new Map<string, number>()
    for (const n of deck.notes) totals.set(n.theme, (totals.get(n.theme) ?? 0) + 1)
    of = new Map([...totals.keys()].map((id) => [id, new Map<string, number>()]))
    for (const { theme: id, topic = '' } of deck.notes) of.get(id)!.set(topic, (of.get(id)!.get(topic) ?? 0) + 1 / totals.get(id)!)
    themeShares.set(deck, of)
  }
  return of.get(theme) ?? new Map()
}

/** A fifth of a theme is of his topics: it's his (repairs are a fourth of English Daily's "Work in a house"). */
const HIS = 0.2
/** A third of it is for everyone: it's everyone's, whatever the rest is ("Family" is half "Your Khmer roots"). */
const EVERYONES = 1 / 3

function whoseTheme(deck: Deck, theme: string, topics: readonly string[]): Whose {
  const shares = sharesOf(deck, theme)
  const his = topics.reduce((sum, id) => sum + (shares.get(id) ?? 0), 0)
  return his >= HIS ? 'his' : (shares.get('') ?? 0) >= EVERYONES || !shares.size ? 'everyone' : 'other'
}

const whosePack = (pack: Pack, topics: readonly string[]): Whose => (!pack.topic ? 'everyone' : topics.includes(pack.topic) ? 'his' : 'other')

/** His topics' in front, then everyone's; the rest apart. Never asked, or no topics in this deck: all of it as always. */
function split<T>(deck: Deck, topics: readonly string[] | undefined, all: readonly T[], whose: (x: T, topics: readonly string[]) => Whose): { mine: T[]; more: T[] } {
  if (!topics || !topicsOf(deck).length) return { mine: [...all], more: [] }
  const of = (who: Whose) => all.filter((x) => whose(x, topics) === who)
  return { mine: [...of('his'), ...of('everyone')], more: of('other') }
}

export const splitThemes = (deck: Deck, topics: readonly string[] | undefined): { mine: Theme[]; more: Theme[] } =>
  split(deck, topics, deck.themes, (t, his) => whoseTheme(deck, t.id, his))

export const splitPacks = (deck: Deck, topics: readonly string[] | undefined): { mine: Pack[]; more: Pack[] } =>
  split(deck, topics, deck.packs ?? [], whosePack)
