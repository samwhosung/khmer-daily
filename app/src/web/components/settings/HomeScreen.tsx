import { useId, useState } from 'react'
import { ChevronDown, Smartphone } from 'lucide-react'
import { hasAnswers } from '../../lib/adult'
import { cn } from '../../lib/cn'
import { useEventLog } from '../../lib/events'
import { useT } from '../../lib/i18n'
import { install, useInstallWay } from '../../lib/install'
import { IPhoneSteps } from '../today/InstallTip'
import { Card } from '../ui/Card'
import { Step } from '../ui/Step'

/** "Put it on your Home Screen", always here for whoever waved the tip on Today away. Not in the installed app, nor on a computer. */
export function HomeScreen({ signedIn }: { signedIn: boolean }) {
  const way = useInstallWay()
  const { events } = useEventLog()
  const t = useT('today').install
  const f = useT('facebook').install
  const [open, setOpen] = useState(false)
  const id = useId()
  if (!way) return null
  const steps = way !== 'prompt'
  return (
    <Card className="mt-8">
      <button
        type="button"
        aria-expanded={steps ? open : undefined}
        aria-controls={steps && open ? id : undefined}
        onClick={() => (steps ? setOpen(!open) : void install())}
        className="flex min-h-16 w-full items-center gap-3.5 rounded-card px-4 py-2.5 text-left transition-colors hover:bg-surface-2"
      >
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
          <Smartphone size={19} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px]">{t.iosTitle}</span>
          <span className="block text-[13px] text-muted">{steps ? f.how : t.body}</span>
        </span>
        {steps && <ChevronDown size={18} className={cn('shrink-0 text-faint transition-transform', open && 'rotate-180')} aria-hidden />}
      </button>
      {steps && open && (
        <div id={id} className="px-4 pb-4 pt-1">
          {way === 'ios' ? (
            <IPhoneSteps hasProgress={hasAnswers(events)} signedIn={signedIn} />
          ) : (
            <ol className="flex flex-col gap-2.5 pl-[54px] text-[15px]">
              <Step n={1}>{f.openMenu}</Step>
              <Step n={2}>
                {t.choose} <b lang="en">“{f.addTo}”</b> {f.or} <b lang="en">“{f.installApp}”</b>
              </Step>
              <Step n={3}>{t.openThere}</Step>
            </ol>
          )}
        </div>
      )}
    </Card>
  )
}
