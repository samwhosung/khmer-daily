import { X } from 'lucide-react'
import type { Dialogue } from '@shared/content'
import { useT } from '../../lib/i18n'
import { useSettings } from '../../lib/settings'
import { DialogueBack } from '../Dialogue'
import { useTapGuard, type Action } from '../ui/ActionBar'
import { Button } from '../ui/Button'
import { IconButton } from '../ui/IconButton'
import { useFocusFirst } from '../ui/useFocusFirst'
import { useBarKeys } from './useBarKeys'

/**
 * After a conversation: the whole of it to hear again and read. Not RoundEnd: nothing was scored, and
 * the transcript is long, so it scrolls and the buttons stay at the thumb. The first action is the big one.
 */
export function ConversationEnd({ note, actions, onClose }: { note: Dialogue; actions: readonly [Action, ...Action[]]; onClose: () => void }) {
  const t = useT('play')
  const c = useT('common')
  const [settings] = useSettings()
  useBarKeys(actions[0])
  const tap = useTapGuard('end')
  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-bg">
      <header className="shrink-0 border-b border-line pt-safe">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-1 px-2">
          <IconButton label={c.close} onClick={onClose}>
            <X size={22} />
          </IconButton>
          <h1 ref={useFocusFirst()} tabIndex={-1} className="min-w-0 flex-1 pr-11 text-center text-[16px] font-semibold leading-tight text-balance outline-none">{t.part.whole}</h1>
        </div>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-xl px-5 pb-6 pt-5 animate-rise">
          <DialogueBack note={note} showKhmer={settings.showKhmerScript} />
          <p className="mt-6 text-center text-[13px] text-muted text-balance">{t.round.justForFun}</p>
        </div>
      </main>
      <footer className="shrink-0 border-t border-line pb-safe">
        <div className="mx-auto flex max-w-md flex-col gap-1 px-6 py-3">
          {actions.map((a, i) => (
            <Button key={a.label} size={i ? 'md' : 'lg'} variant={i ? 'ghost' : 'primary'} block {...tap(a.run)}>
              {a.label}
            </Button>
          ))}
        </div>
      </footer>
    </div>
  )
}
