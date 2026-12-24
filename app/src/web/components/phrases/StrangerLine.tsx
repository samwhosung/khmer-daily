import { Link } from 'react-router'
import { isDialogue } from '@shared/content'
import { useDeck } from '../../lib/content'
import { useEventLog } from '../../lib/events'
import { useT } from '../../lib/i18n'
import { firstRunDue } from '../../lib/intro'
import { num } from '../../lib/num'
import { session } from '../../lib/session'
import { useStore } from '../../lib/store'

/** On a phrase page, for someone a friend's link brought here (no answers, no account, never on the first screen: whoever skipped that has started): what this is, and where it starts. */
export function StrangerLine() {
  const t = useT('facebook').stranger
  const { deck } = useDeck()
  const { loaded } = useEventLog()
  useStore(session)
  if (!deck || !loaded || !firstRunDue()) return null
  const n = Math.floor(deck.notes.filter((x) => !isDialogue(x)).length / 100) * 100
  return (
    <p className="mt-6 rounded-2xl bg-accent-soft py-2 pl-4 pr-2 text-left text-[15px] leading-snug">
      {/* With big phone text Start goes below: beside it, the words would stand in a column of one each. */}
      <Link to="/" className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
        <span className="flex-[1_1_8rem] py-1">{t.about(num(n))}</span>
        <span className="inline-flex h-11 shrink-0 items-center rounded-full bg-accent px-5 font-semibold text-accent-fg">{t.start}</span>
      </Link>
    </p>
  )
}
