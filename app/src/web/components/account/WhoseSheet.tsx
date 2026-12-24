import { Trash2, UserCheck } from 'lucide-react'
import { whoseAnswers } from '../../lib/auth'
import { useT } from '../../lib/i18n'
import { useStore } from '../../lib/store'
import { Sheet } from '../ui/Sheet'
import { Choice } from './parts'

/** Asked while signing in on a phone that holds another account's answers. Closing it stops the sign-in. */
export function WhoseSheet() {
  const t = useT('accounts').whose
  const question = useStore(whoseAnswers)
  if (!question) return null
  const { answers, unsynced, decide } = question
  return (
    <Sheet open onClose={() => decide('cancel')} title={t.title}>
      <div className="flex flex-col gap-3">
        <p className="mb-1 text-[15px]">{t.body(answers)}</p>
        <Choice icon={<UserCheck size={22} />} label={t.mine} onClick={() => decide('mine')} />
        <Choice icon={<Trash2 size={22} />} label={t.remove} hint={unsynced ? t.unsaved(unsynced) : t.safe} warn={unsynced > 0} onClick={() => decide('remove')} />
      </div>
    </Sheet>
  )
}
