import { useEffect } from 'react'
import { prefetch, stopAudio } from '../../lib/audio'

/** A round's clips, fetched when it starts, so it goes on without a connection; silence when it's left. Pass the same array while the round lasts. */
export function useRoundSound(files: readonly string[]) {
  useEffect(() => prefetch([...files]), [files])
  useEffect(() => stopAudio, [])
}
