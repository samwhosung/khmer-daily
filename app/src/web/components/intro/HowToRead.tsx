import { useMemo } from 'react'
import { isCourseCard } from '@shared/content'
import { APP_COURSE } from '../../lib/app'
import { useEventLog } from '../../lib/events'
import { useT } from '../../lib/i18n'
import { openIntro } from '../../lib/intro'
import { BOX_ROW, BoxRowText } from '../BoxRow'

/** With this many phrases answered he has met the spelling often enough. */
const FIRST = 4
/** The guide's panel "Reading the spelling". */
const SPELLING_PANEL = 2

/** On his first few phrases, where there's a way into the guide. Khmer Daily only. */
export function useNewToSpelling(): boolean {
  const { events } = useEventLog()
  return useMemo(() => {
    if (APP_COURSE === 'en') return false
    const met = new Set<string>()
    for (const e of events) {
      if (e.kind === 'review' && isCourseCard(e.cardId, APP_COURSE)) met.add(e.cardId.split(':')[0])
      if (met.size >= FIRST) return false
    }
    return true
  }, [events])
}

/** A row of the box under a phrase that opens the guide at its spelling. The screen it's on has to have an IntroSheet. */
export function HowToRead() {
  const { howToRead } = useT('stumbles')
  return (
    <button type="button" onClick={() => openIntro(SPELLING_PANEL)} className={BOX_ROW}>
      <BoxRowText>{howToRead}</BoxRowText>
    </button>
  )
}
