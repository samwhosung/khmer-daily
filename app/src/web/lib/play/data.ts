// What the games are dealt from, and which of them have enough for a full round.
import { useMemo } from 'react'
import type { Deck } from '@shared/content'
import { useClearDrawings } from '../art'
import { readyDrill } from '../drill'
import { useStudyData } from '../scheduler'
import { readyComebacks } from './comebacks'
import { metFrom, type Met } from './met'
import { readyMix } from './mix'
import { readyPacks } from './packs'
import { readyPart } from './part'
import { readyPictures } from './pictures'
import type { Game } from './round'

export interface PlayData {
  deck: Deck
  met: Met
  /** Phrases whose drawing works without words; null until the drawings are here (they come after the deck). */
  clear: ReadonlySet<string> | null
}

export const isReady: Record<Game, (d: PlayData) => boolean> = {
  packs: (d) => readyPacks(d.deck),
  mix: (d) => readyMix(d.deck, d.met),
  comebacks: (d) => readyComebacks(d.deck, d.met),
  pictures: (d) => !!d.clear && readyPictures(d.deck, d.met, d.clear),
  part: (d) => readyPart(d.deck, d.met),
  prices: (d) => readyDrill(d.deck, d.met.words),
}

/** Live: it changes with every answer and every minute. A round takes its own copy (components/play/PlayGate.tsx). Null while loading. */
export function usePlayData(): PlayData | null {
  const data = useStudyData()
  const clear = useClearDrawings()
  const met = useMemo(() => data && metFrom(data), [data])
  return useMemo(() => data && met && { deck: data.deck, met, clear }, [data, met, clear])
}
