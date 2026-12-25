import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { X } from 'lucide-react'
import { isCourseCard } from '@shared/content'
import { accountSheet, NAME_NOW } from '../../lib/accountSheet'
import { APP_COURSE } from '../../lib/app'
import { useBackupCode } from '../../lib/backupCode'
import { useEventLog } from '../../lib/events'
import { useT } from '../../lib/i18n'
import { safariForgets } from '../../lib/install'
import { useProgress } from '../../lib/knowledge'
import { acceptSignedOut, session } from '../../lib/session'
import { useStore } from '../../lib/store'
import { waveAway } from '../../lib/waveAway'
import { IconButton } from '../ui/IconButton'

const answersLine = waveAway('kd-backup-hidden-until')
const codeLine = waveAway('kd-code-hidden-until')
/** Fewer answers than this are quickly made again. */
const WORTH_KEEPING = 50

/** How many answers would be lost with this browser: 0 with an account, or while there are too few to miss. */
export function useAtStake(): number {
  const { events, unsynced } = useEventLog()
  const { status, left } = useStore(session)
  if (status === 'signed-in') return 0
  // Signed out, the older ones are still in his account.
  const answers = events.filter((e) => e.kind === 'review' && isCourseCard(e.cardId, APP_COURSE) && (!left || unsynced.has(e.id))).length
  return answers < WORTH_KEEPING ? 0 : answers
}

export type Unsafe = 'ended' | 'left' | 'code' | 'answers'

/**
 * What isn't safe, if anything: his login ended by itself (Safari, half a year away, a new code on
 * another phone); his account has no backup code yet, or one this phone doesn't have and no passkey
 * beside it (he may never have written it down); or he has something to lose and no account, or has signed out of it.
 */
export function useBackUpLine(): Unsafe | null {
  const { me, ended, left } = useStore(session)
  const atStake = useAtStake()
  const code = useBackupCode()
  const codeAway = codeLine.useAway()
  const answersAway = answersLine.useAway()
  if (ended) return 'ended'
  // me.code undefined: a server from before the codes. code undefined: not read yet.
  if (me) return !codeAway && (me.code === null || (me.code && !me.passkeys.length && code === null)) ? 'code' : null
  return atStake && !answersAway ? (left ? 'left' : 'answers') : null
}

/** That in one line on Today (OneTip says when), and what to do about it. ✕ hides it for two weeks. */
export function BackUp({ line }: { line: Unsafe }) {
  const progress = useProgress()
  const t = useT('accounts').today
  const { codeElsewhere, codeCheck } = useT('mend')
  const { action } = useT('intro').backUp
  const { onlyHere, inSafari } = useT('counts')
  const { me } = useStore(session)
  if (line === 'answers')
    return (
      <Line text={(safariForgets() ? inSafari : onlyHere)(progress?.started ?? 0)} action={action} onHide={answersLine.hide}>
        {(inside) => (
          <Link to="/settings#sync" state={NAME_NOW} className={look}>
            {inside}
          </Link>
        )}
      </Line>
    )
  const out = line === 'ended' || line === 'left'
  const [text, todo] = out ? [line === 'left' ? t.left : t.ended, t.signIn] : me?.code ? [codeElsewhere, codeCheck] : [t.noCode, t.makeCode]
  return (
    <Line text={text} action={todo} onHide={line === 'ended' ? acceptSignedOut : line === 'left' ? answersLine.hide : codeLine.hide}>
      {(inside) => (
        <button type="button" onClick={() => accountSheet.set({ show: out ? 'sign-in' : 'code' })} className={look}>
          {inside}
        </button>
      )}
    </Line>
  )
}

/** What's tapped in a Line. */
export const look = 'min-w-0 flex-1 py-3 text-left leading-snug'

/** A tip in one line, with ✕. */
export function Line({ text, action, onHide, children }: { text: string; action: string; onHide: () => void; children: (inside: ReactNode) => ReactNode }) {
  const { hide } = useT('intro').backUp
  return (
    <div className="mt-3 flex items-center gap-1 rounded-2xl bg-surface-2 pl-4 pr-1 text-[14px]">
      {children(
        <>
          {text} <span className="font-semibold whitespace-nowrap text-accent">{action}</span>
        </>,
      )}
      <IconButton label={hide} onClick={onHide}>
        <X size={18} />
      </IconButton>
    </div>
  )
}
