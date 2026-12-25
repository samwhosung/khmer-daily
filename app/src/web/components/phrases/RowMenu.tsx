import type { ReactNode } from 'react'
import { Check, ListStart, Maximize2, Star } from 'lucide-react'
import { isDialogue, type Note } from '@shared/content'
import { useFace } from '../../lib/course'
import { cardAction } from '../../lib/events'
import { useT } from '../../lib/i18n'
import { startCard } from '../../lib/knowledge'
import { setSaved, useSaved } from '../../lib/saved'
import { useStudyData } from '../../lib/scheduler'
import { Sheet } from '../ui/Sheet'

function Item({ icon, children, onClick, disabled }: { icon: ReactNode; children: string; onClick?: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-14 w-full items-center gap-3.5 rounded-2xl px-3 text-left text-[16px] font-medium transition-colors enabled:hover:bg-surface-2 disabled:text-muted"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted">{icon}</span>
      {children}
    </button>
  )
}

/** Holding a row: show it to someone, save it, learn it next. The last two show what they did in place. */
export function RowMenu({ note, onClose, onShow }: { note: Note | null; onClose: () => void; onShow: (note: Note) => void }) {
  const t = useT('phrases')
  const { face, targetLang } = useFace()
  const saved = useSaved()
  const states = useStudyData()?.states
  if (!note) return null
  const isSaved = saved.includes(note.id)
  const start = states && startCard(note.id, states)
  const next = (['listen', 'say'] as const).some((k) => states?.get(`${note.id}:${k}`)?.prioritized)
  return (
    <Sheet open onClose={onClose} label={note.r} title={<span lang={targetLang}>{isDialogue(note) ? face(note).meaning : note.r}</span>}>
      <div className="-mx-2 flex flex-col pb-2">
        {/* A Khmer speaker reads the English course's page as it is; a conversation is for listening. */}
        {face(note).script && !isDialogue(note) && (
          <Item
            icon={<Maximize2 size={19} />}
            onClick={() => {
              onClose()
              onShow(note)
            }}
          >
            {t.page.showThem}
          </Item>
        )}
        <Item icon={<Star size={19} className={isSaved ? 'fill-current text-accent' : undefined} />} onClick={() => void setSaved(note, !isSaved)}>
          {isSaved ? t.page.unsave : t.page.save}
        </Item>
        {(start || next) && (
          <Item icon={next ? <Check size={19} /> : <ListStart size={19} />} disabled={next} onClick={start ? () => void cardAction(start, 'prioritize') : undefined}>
            {next ? t.progress.upNext : isDialogue(note) ? t.progress.learnTalkNext : t.progress.learnItNext}
          </Item>
        )}
      </div>
    </Sheet>
  )
}
