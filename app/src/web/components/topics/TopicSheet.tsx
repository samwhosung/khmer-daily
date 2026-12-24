import { useState } from 'react'
import { useDeck, useTopics } from '../../lib/content'
import { useT } from '../../lib/i18n'
import { useSettings } from '../../lib/settings'
import { pickedTopics, topicsOf } from '../../lib/topics'
import { Button } from '../ui/Button'
import { Sheet } from '../ui/Sheet'
import { TopicPicker } from './TopicPicker'

/** "What do you need Khmer for?", from Settings and from the card on Today. Closing it keeps his picks too, like the level sheet. */
export function TopicSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return open ? <Open onClose={onClose} /> : null
}

function Open({ onClose }: { onClose: () => void }) {
  const { deck } = useDeck()
  const [, update] = useSettings()
  // For someone from before topics, those he was already in: that's what his order goes by until he picks.
  const topics = useTopics(deck)
  const t = useT('people').topics
  const [before] = useState(() => (deck ? pickedTopics(deck, topics).map((x) => x.id) : []))
  const [picked, setPicked] = useState(before)
  const save = () => {
    update({ topics: picked })
    onClose()
  }
  // Only looked: nothing is written, so someone from before topics keeps his order (decisions/0017).
  const close = () => (picked.length === before.length && picked.every((id) => before.includes(id)) ? onClose() : save())
  return (
    <Sheet
      open
      onClose={close}
      title={t.title}
      footer={
        <Button size="lg" block onClick={save}>
          {picked.length ? t.save : t.everyday}
        </Button>
      }
    >
      <p className="mb-3 text-[14px] text-muted">{t.body}</p>
      {/* Room for the ring of the cards at the edge. */}
      <div className="-mx-0.5 px-0.5 pb-0.5">
        <TopicPicker topics={topicsOf(deck)} picked={picked} onChange={setPicked} />
      </div>
    </Sheet>
  )
}
