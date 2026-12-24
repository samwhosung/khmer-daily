import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { APP_COURSE } from '../../lib/app'
import { playAudio } from '../../lib/audio'
import { useDeck } from '../../lib/content'
import { useT } from '../../lib/i18n'
import { useSettings } from '../../lib/settings'
import { pickedTopics, topicsOf } from '../../lib/topics'
import { yesWords } from '../../lib/yes'
import { TopicSheet } from '../topics/TopicSheet'
import { Segmented } from '../ui/Segmented'
import { Row } from './Group'

/** What the first run asked, to change later: baat or jaa (Khmer Daily), and what he needs it for (a deck with topics). */
export function AboutYouRows() {
  const { deck } = useDeck()
  const [settings, update] = useSettings()
  const p = useT('people')
  const [picking, setPicking] = useState(false)
  if (!deck) return null
  const { man, woman } = yesWords(deck)
  const picked = pickedTopics(deck, settings.topics)
  return (
    <>
      {APP_COURSE === 'km' && (
        // Its hint gets the full width: beside the two words it would run to seven lines on a small phone.
        <div className="px-4 py-2.5">
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <span className="text-[16px]">{p.settings.yes}</span>
            <Segmented
              label={p.settings.yes}
              value={settings.learner ?? 'man'}
              options={[
                { value: 'man', label: man.r },
                { value: 'woman', label: woman.r },
              ]}
              onChange={(learner) => {
                update({ learner })
                const { audio } = learner === 'woman' ? woman : man
                if (audio) void playAudio(audio)
              }}
            />
          </div>
          <p className="mt-1 text-[13px] text-muted">{p.settings.yesHint(man.r, woman.r)}</p>
        </div>
      )}
      {topicsOf(deck).length > 0 && (
        <>
          <button type="button" onClick={() => setPicking(true)} className="block w-full text-left transition-colors hover:bg-surface-2/60">
            <Row
              label={p.settings.topics}
              hint={picked.length ? picked.map((t) => `${t.emoji} ${t.title}`).join(' · ') : settings.topics ? p.topics.everyday : p.settings.notPicked}
            >
              <ChevronRight size={18} className="text-muted" aria-hidden />
            </Row>
          </button>
          <TopicSheet open={picking} onClose={() => setPicking(false)} />
        </>
      )}
    </>
  )
}
