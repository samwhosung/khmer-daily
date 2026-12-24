// The two words for "yes", baat and jaa: what Khmer Daily asks instead of "are you a man or a
// woman?", because it's the reason it needs to know (decisions/0016).
import type { Deck } from '@shared/content'
import type { Settings } from '@shared/api'

export type Learner = NonNullable<Settings['learner']>

/** Each word as the deck spells it, in the voice of whoever says it. Before the deck is there: just the words. */
export function yesWords(deck: Pick<Deck, 'lexicon'> | undefined): Record<Learner, { r: string; audio?: string }> {
  const baat = deck?.lexicon['បាទ']
  const jaa = deck?.lexicon['ចាស']
  return {
    man: { r: baat?.r ?? 'baat', audio: baat?.audioM ?? baat?.audio },
    woman: { r: jaa?.r ?? 'jaa', audio: jaa?.audio ?? jaa?.audioM },
  }
}
