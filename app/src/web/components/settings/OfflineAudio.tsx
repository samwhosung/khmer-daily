import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CircleCheck, Download, Square } from 'lucide-react'
import { audioDownload, downloadAudio, savedClips, stopAudioDownload } from '../../lib/audio'
import { useDeck } from '../../lib/content'
import { useEventLog } from '../../lib/events'
import { useT } from '../../lib/i18n'
import { num } from '../../lib/num'
import { statesFor } from '../../lib/scheduler'
import { useSettings } from '../../lib/settings'
import { ASK_MB, megabytes, SETS, soundSets, soundsOffer, type SoundSet } from '../../lib/soundSets'
import { useStore } from '../../lib/store'
import { pickedTopics } from '../../lib/topics'
import { Button } from '../ui/Button'
import { IconButton } from '../ui/IconButton'
import { Group, Row } from './Group'

/** Download and Stop are in the same place: a second tap this soon was meant for the first one. */
const DOUBLE_TAP_MS = 400
/** Before the sets are worked out (see below). */
const SETTLE_MS = 200

/** The sounds for when there's no signal: what he needs next, his topics, or all of them. */
export function OfflineAudio() {
  const { deck } = useDeck()
  const log = useEventLog()
  const [settings] = useSettings()
  const t = useT('offline')
  const s = useT('settings').offline
  const l = useT('load')
  const c = useT('common')
  const { set: at, running, problem } = useStore(audioDownload)
  const [asking, setAsking] = useState<SoundSet | null>(null)

  const [sets, setSets] = useState<Record<SoundSet, string[]> | null>(null)
  // A moment later: it goes through all his answers, and the switch he just tapped above shouldn't wait for that.
  useEffect(() => {
    if (!deck || !log.loaded) return
    const timer = setTimeout(() => setSets(soundSets({ deck, log, settings, states: statesFor(deck, log, settings, Date.now()) })), SETTLE_MS)
    return () => clearTimeout(timer)
  }, [deck, log, settings])

  const [have, setHave] = useState<ReadonlySet<string> | null>(null)
  // Looked at again when a download ends, however it does.
  const busy = !!running
  useEffect(() => {
    if (busy) return
    let live = true
    void savedClips().then((x) => live && setHave(x))
    return () => {
      live = false
    }
  }, [busy])

  /** How many of each are on the phone. */
  const cached = useMemo(() => {
    if (!sets || !have) return null
    const count = (k: SoundSet) => sets[k].filter((f) => have.has(f)).length
    return { soon: count('soon'), topics: count('topics'), all: count('all') }
  }, [sets, have])

  const topics = deck ? pickedTopics(deck, settings.topics) : []
  const tapped = useRef(-DOUBLE_TAP_MS)
  const once = (act: () => void) => () => {
    if (performance.now() - tapped.current < DOUBLE_TAP_MS) return
    tapped.current = performance.now()
    act()
  }
  const complete = (k: SoundSet) => !!sets && !!cached && sets[k].length > 0 && cached[k] >= sets[k].length
  const left = (k: SoundSet) => megabytes(sets![k].length - cached![k])
  /** From here: whoever goes by keyboard or screen reader is taken from Download to Stop. */
  const startedHere = useRef(false)
  const start = (k: SoundSet) => {
    setAsking(null)
    startedHere.current = true
    tapped.current = performance.now()
    if (!sets) return
    soundsOffer.hide()
    void downloadAudio(sets[k], k)
  }

  const hint = (k: SoundSet): ReactNode => {
    if (running && at === k) return s.saving(num(running.saved), num(running.total))
    if (!sets || !cached) return '…'
    if (complete(k)) return t.saved
    if (asking === k && !busy) return t.sure(left(k))
    // What went wrong is read out: he may be doing something else by then.
    if (problem && at === k)
      return (
        <span role="alert">
          {problem === 'full' ? l.full(num(cached[k]), num(sets[k].length)) : typeof problem === 'number' ? s.failed(num(problem)) : s[problem]}
        </span>
      )
    const size = t.size(left(k), cached[k] > 0)
    return k === 'topics' ? `${topics.map((x) => x.title).join(', ')} · ${size}` : size
  }

  // Once he has them all, the parts say nothing more.
  const shown = complete('all') ? (['all'] as const) : SETS.filter((k) => k !== 'topics' || topics.length > 0)
  return (
    <Group title={t.title}>
      {shown.map((k) => (
        <div key={k}>
          <Row label={t[k]} hint={hint(k)}>
            {running && at === k ? (
              <Button autoFocus={startedHere.current} variant="secondary" className="scroll-mb-28" icon={<Square size={14} className="fill-current" />} onClick={once(stopAudioDownload)}>
                {l.stop}
              </Button>
            ) : complete(k) ? (
              <CircleCheck size={24} className="mx-2.5 shrink-0 text-good" aria-hidden />
            ) : (
              asking !== k && (
                <IconButton
                  label={`${t.download}: ${t[k]}`}
                  tone="soft"
                  disabled={!cached || busy}
                  onClick={once(() => (left(k) > ASK_MB ? setAsking(k) : start(k)))}
                >
                  <Download size={20} />
                </IconButton>
              )
            )}
          </Row>
          {asking === k && !busy && cached && (
            <div role="group" aria-label={t.sure(left(k))} className="flex flex-wrap gap-2 px-4 pb-4 animate-rise">
              {/* In sight: not under the tab bar. */}
              <Button autoFocus variant="secondary" className="flex-1 scroll-mb-28" icon={<Download size={18} />} onClick={() => start(k)}>
                {t.download}
              </Button>
              <Button variant="ghost" onClick={() => setAsking(null)}>
                {c.cancel}
              </Button>
            </div>
          )}
          {running && at === k && (
            <div className="px-4 pb-3">
              <div
                className="h-2 overflow-hidden rounded-full bg-surface-2"
                role="progressbar"
                aria-label={s.downloading}
                aria-valuemin={0}
                aria-valuemax={running.total}
                aria-valuenow={running.saved}
              >
                <div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${(running.saved / running.total) * 100}%` }} />
              </div>
            </div>
          )}
        </div>
      ))}
    </Group>
  )
}
