import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAudioTrouble, wontLoad } from '../../lib/audio'
import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'
import { IN_APP } from '../../lib/inApp'
import { firstRunDue, firstRunOpen } from '../../lib/intro'
import { useStudyData } from '../../lib/scheduler'
import { setWith } from '../../lib/soundSets'
import { soundNotice } from '../../lib/trouble'

const link = 'inline-flex min-h-11 items-center px-2 font-semibold text-accent underline-offset-2 hover:underline'

/**
 * Under a front's play button, only while one of its clips won't load: say so, and offer another try.
 * `onRetry` is for a front that waits for the end of its clip (Comebacks): it plays it itself.
 */
export function SoundTrouble({ files, onRetry, className }: { files: string[]; onRetry?: () => void; className?: string }) {
  const retry = useAudioTrouble(files)
  const t = useT('study').faces
  const c = useT('common')
  // The line at the top may still be there from the list he came from, over the phrase.
  useEffect(() => void (retry && soundNotice.set(null)), [retry])
  if (!retry) return null
  return (
    <div role="status" data-sound-trouble className={cn('flex flex-col items-center text-[14px] text-muted animate-fade', className)}>
      {/* With big phone text "Try again" goes under it, in one piece. */}
      <div className="flex flex-wrap items-center justify-center text-center">
        {navigator.onLine ? t.noSound : t.noSoundOffline}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            ;(onRetry ?? retry)()
          }}
          className={link}
        >
          {c.tryAgain}
        </button>
      </div>
      {/* Offline and it didn't play, so it isn't saved on this phone. Not in the first run or its quick check: it would lead him out of there. */}
      {!navigator.onLine && !IN_APP && !firstRunOpen.get() && !firstRunDue() && <SaveSounds file={files.find((f) => wontLoad([f]))} />}
    </div>
  )
}

/** To the downloads in Settings, with the name of the one that has this sound: he may have saved another. */
function SaveSounds({ file }: { file?: string }) {
  const data = useStudyData()
  const t = useT('study').faces
  const sets = useT('offline')
  const [set] = useState(() => data && file && setWith(data, file))
  return (
    <Link to="/settings#offline" onClick={(e) => e.stopPropagation()} className={cn(link, '-mt-2 text-center')}>
      {t.saveSounds}
      {set && `: ${sets[set]}`}
    </Link>
  )
}
