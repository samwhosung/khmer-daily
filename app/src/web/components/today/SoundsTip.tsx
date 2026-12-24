import { useEffect, useState, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router'
import { Download, X } from 'lucide-react'
import { APP_COURSE } from '../../lib/app'
import { downloadAudio, savedClips } from '../../lib/audio'
import { useT } from '../../lib/i18n'
import { inFirstDays } from '../../lib/level'
import { mayKeepSounds } from '../../lib/nextSounds'
import { useStudyData } from '../../lib/scheduler'
import { ASK_MB, megabytes, soundSets, soundsOffer } from '../../lib/soundSets'
import { createStore, useStore } from '../../lib/store'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { IconButton } from '../ui/IconButton'

/** Today's own sounds and the drawings come first. */
const WAIT_MS = 4000
/** With less than this to get, he has saved them already. */
const WORTH_MB = 2

/** How many MB of his next two weeks aren't on the phone. Looked up once per opening of the app. */
const offer = createStore<number | null>(null)

const subscribe = (cb: () => void) => {
  const events = ['online', 'offline']
  events.forEach((e) => addEventListener(e, cb))
  return () => events.forEach((e) => removeEventListener(e, cb))
}

/**
 * Whether Today offers the download that Settings has: from the second study day on, with a connection and room for it.
 * `free`: nothing else wants the place. It's worked out while he's on Today and shown the next time he comes back there:
 * it would push the games down under his finger.
 */
export function useSoundsTip(free: boolean): boolean {
  const data = useStudyData()
  const online = useSyncExternalStore(subscribe, () => navigator.onLine)
  const due = !soundsOffer.useAway() && free && online && !!data && !inFirstDays(data.log.events, data.settings, data.now, APP_COURSE, 1)
  const [ready] = useState(() => !!offer.get())
  useEffect(() => {
    if (!due || offer.get() || typeof caches === 'undefined') return
    let live = true
    const timer = setTimeout(async () => {
      if (!mayKeepSounds()) return
      const have = await savedClips()
      if (!live) return
      const mb = megabytes(soundSets(data).soon.filter((f) => !have.has(f)).length)
      if (mb >= WORTH_MB) offer.set(mb)
    }, WAIT_MS)
    return () => {
      live = false
      clearTimeout(timer)
    }
    // Not again with every minute's new data.
  }, [due])
  return due && ready && mayKeepSounds()
}

/** "No signal sometimes?", once: Save starts the download and shows it in Settings, where he finds it from then on. */
export function SoundsTip() {
  const data = useStudyData()
  const mb = useStore(offer)
  const t = useT('offline').tip
  const { hide } = useT('people').tip
  const navigate = useNavigate()
  if (!data || !mb) return null
  const save = () => {
    soundsOffer.hide()
    void downloadAudio(soundSets(data).soon, 'soon')
    void navigate('/settings#offline')
  }
  return (
    <Card role="region" aria-labelledby="sounds-tip" className="relative mt-3 px-4 pb-4 pt-3.5 animate-rise">
      <IconButton label={hide} className="absolute right-1 top-1" onClick={soundsOffer.hide}>
        <X size={18} />
      </IconButton>
      <h2 id="sounds-tip" className="pr-9 text-[16px] font-semibold">
        {t.title}
      </h2>
      <p className="mt-0.5 pr-6 text-[14px] text-muted">{t.body(mb)}{mb > ASK_MB && ` ${t.big}`}</p>
      <Button variant="secondary" className="mt-3" icon={<Download size={18} />} onClick={save}>
        {t.save}
      </Button>
    </Card>
  )
}
