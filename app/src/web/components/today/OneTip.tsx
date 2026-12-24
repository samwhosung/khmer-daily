import { useState } from 'react'
import { IN_APP } from '../../lib/inApp'
import { useInstallTip } from '../../lib/install'
import { useStore } from '../../lib/store'
import { roomAtStart, unsavedAnswers } from '../../lib/trouble'
import { LeaveCard } from '../leave/LeaveCard'
import { TopicsTip, useTopicsTip } from '../topics/TopicsTip'
import { BackUp, useBackUpLine } from './BackUp'
import { InstallTip, useInstallCard } from './InstallTip'
import { SoundsTip, useSoundsTip } from './SoundsTip'

type Tip = 'ended' | 'code' | 'answers' | 'leave' | 'topics' | 'install' | 'sounds'

/** What Today has to say besides the cards, most important first. */
function useMostImportant(): Tip | null {
  const line = useBackUpLine()
  const topics = useTopicsTip()
  const install = useInstallTip()
  const card = useInstallCard()
  const unsaved = useStore(unsavedAnswers)
  const { full, lost } = useStore(roomAtStart)
  const cantKeep = unsaved || full || lost
  const sounds = useSoundsTip(!cantKeep && !line && !topics && !install && !IN_APP)
  if (cantKeep) return null // the phone can't keep his answers: that line (Unsaved) comes before all of these
  if (line === 'ended') return line
  // What this version changed for him, before any advice; after a few days, behind the reminder to back up.
  if (topics && !IN_APP && (topics === 'news' || !line)) return 'topics'
  if (line === 'code') return line
  // Inside Facebook's browser there's nothing to install or to back up: how to get out instead.
  if (IN_APP) return 'leave'
  // On an iPhone the install card says in its own words that his answers are only here. Later it's one line and doesn't:
  // backing up comes first, since the Home Screen app starts empty without it.
  return install === 'ios' && card ? 'install' : (line ?? (install ? 'install' : sounds ? 'sounds' : null))
}

/**
 * The one tip Today shows. Once he has dealt with it or waved it away, the next one waits until he comes back to Today:
 * it would come up under his finger. Only an account in danger doesn't wait, nor does what this version changed: on the
 * first visit after it the topics come a moment later than Today, which begins with the phrases kept on the phone.
 */
export function useOneTip(): Tip | null {
  const tip = useMostImportant()
  const [shown, setShown] = useState(tip)
  if (tip && tip !== shown && (!shown || (tip === 'topics' && shown !== 'ended'))) setShown(tip)
  return tip === shown || tip === 'ended' || (tip === 'code' && shown !== 'topics') ? tip : null
}

export function OneTip({ tip, hasProgress, signedIn }: { tip: Tip; hasProgress: boolean; signedIn: boolean }) {
  if (tip === 'leave') return <LeaveCard className="mt-3" />
  if (tip === 'topics') return <TopicsTip />
  if (tip === 'install') return <InstallTip hasProgress={hasProgress} signedIn={signedIn} />
  if (tip === 'sounds') return <SoundsTip />
  return <BackUp line={tip} />
}
