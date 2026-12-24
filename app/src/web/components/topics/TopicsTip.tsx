import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { hasAnswers } from '../../lib/adult'
import { useDeck } from '../../lib/content'
import { useEventLog } from '../../lib/events'
import { useT } from '../../lib/i18n'
import { useSettings } from '../../lib/settings'
import { createStore, useStore } from '../../lib/store'
import { topicsOf } from '../../lib/topics'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { IconButton } from '../ui/IconButton'
import { TopicSheet } from './TopicSheet'

const KEY = 'kd-topics-hidden'

function hidden(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}
const away = createStore(hidden())

/** When it first stood on Today, on this phone. */
const SINCE = 'kd-topics-since'
/** So long it's news. Then the reminders to back up come before it again (OneTip): nobody should miss those over it. */
const NEWS_MS = 3 * 86_400_000

function isNews(): boolean {
  try {
    return Date.now() - Number(localStorage.getItem(SINCE) ?? Date.now()) < NEWS_MS
  } catch {
    return true
  }
}

/**
 * For someone who was learning before there were topics, until he has picked some or waved it away. Whoever has minutes
 * began after that (settleMinutes), maybe with a session straight from a shared phrase: "twice as many now" is no news to him.
 */
export function useTopicsTip(): 'news' | 'known' | null {
  const { deck } = useDeck()
  const { events } = useEventLog()
  const [{ topics, minutesPerDay }] = useSettings()
  const due = !useStore(away) && !topics && !minutesPerDay && topicsOf(deck).length > 0 && hasAnswers(events)
  return due ? (isNews() ? 'news' : 'known') : null
}

/** Once on Today (OneTip says when). Until he picks some, his order goes by the topics he was already in. Its ✕ is for good. */
export function TopicsTip() {
  const t = useT('people').tip
  const [picking, setPicking] = useState(false)
  useEffect(() => {
    try {
      if (!localStorage.getItem(SINCE)) localStorage.setItem(SINCE, String(Date.now()))
    } catch {
      // Storage blocked: it stays news.
    }
  }, [])
  const hide = () => {
    away.set(true)
    try {
      localStorage.setItem(KEY, '1')
    } catch {
      // Storage blocked: it's gone for this visit at least.
    }
  }
  return (
    <Card role="region" aria-labelledby="topics-tip" className="relative mt-3 px-4 pb-4 pt-3.5 animate-rise">
      <IconButton label={t.hide} className="absolute right-1 top-1" onClick={hide}>
        <X size={18} />
      </IconButton>
      <h2 id="topics-tip" className="pr-9 text-[16px] font-semibold">
        {t.title}
      </h2>
      <p className="mt-0.5 pr-6 text-[14px] text-muted">{t.body}</p>
      <Button variant="secondary" className="mt-3" onClick={() => setPicking(true)}>
        {t.pick}
      </Button>
      <TopicSheet open={picking} onClose={() => setPicking(false)} />
    </Card>
  )
}
