import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Cloud, Download, Share, SquarePlus, X } from 'lucide-react'
import { NAME_NOW } from '../../lib/accountSheet'
import { APP_COURSE } from '../../lib/app'
import { cn } from '../../lib/cn'
import { useCourse } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { bringsCookies, hideInstallTip, install, useInstallTip } from '../../lib/install'
import { inFirstDays } from '../../lib/level'
import { useStudyData } from '../../lib/scheduler'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { IconButton } from '../ui/IconButton'
import { Step } from '../ui/Step'
import { Line, look } from './BackUp'

/** As a card on the first two study days; whoever hasn't done it by then has seen it, and it's one line. */
const CARD_DAYS = 2

export function useInstallCard(): boolean {
  const data = useStudyData()
  return !data || inFirstDays(data.log.events, data.settings, data.now, APP_COURSE, CARD_DAYS)
}

/**
 * "Put it on your Home Screen", until it's there (OneTip says when); ✕ hides it for two weeks. Settings has the same for good
 * (components/settings/HomeScreen).
 */
export function InstallTip({ hasProgress, signedIn }: { hasProgress: boolean; signedIn: boolean }) {
  const tip = useInstallTip()
  const t = useT('today').install
  const { install: brief } = useT('stumbles')
  const asCard = useInstallCard()
  const [opened, setOpened] = useState(false)
  // The line is gone with the tap: its focus goes to the card in its place.
  const card = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (opened) card.current?.focus({ preventScroll: true })
  }, [opened])
  if (!tip) return null
  if (!asCard && !opened)
    return (
      <Line text={brief.line} action={tip === 'ios' ? brief.how : t.install} onHide={hideInstallTip}>
        {(inside) => (
          <button type="button" onClick={() => (tip === 'ios' ? setOpened(true) : void install())} className={look}>
            {inside}
          </button>
        )}
      </Line>
    )

  return (
    <Card aria-labelledby="install-title" role="region" className="relative mt-3 px-4 pb-4 pt-3.5 animate-rise">
      <IconButton label={t.notNow} className="absolute right-1 top-1" onClick={hideInstallTip}>
        <X size={18} />
      </IconButton>
      <div className="flex items-start gap-3.5 pr-9">
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[20px]">
          📲
        </span>
        <div className="pt-0.5">
          <h2 ref={card} tabIndex={-1} id="install-title" className="text-[16px] font-semibold outline-none">
            {tip === 'ios' ? t.iosTitle : t.title}
          </h2>
          <p className="text-[14px] text-muted">{tip === 'ios' ? t.iosBody : t.body}</p>
        </div>
      </div>

      {tip === 'ios' ? (
        <IPhoneSteps hasProgress={hasProgress} signedIn={signedIn} className="mt-3.5" />
      ) : (
        <div className="mt-3.5 pl-[54px]">
          <Button variant="secondary" icon={<Download size={18} />} onClick={() => void install()}>
            {t.install}
          </Button>
        </div>
      )}
    </Card>
  )
}

/**
 * On an iPhone it's done by hand, and it keeps the progress safe. But a Home Screen app has its own storage, separate from
 * Safari's: what he learned in Safari only comes along through sync, and he reads that before the steps. From iOS 17.2 on the sign-in comes by itself (lib/auth.ts).
 */
export function IPhoneSteps({ hasProgress, signedIn, className }: { hasProgress: boolean; signedIn: boolean; className?: string }) {
  const navigate = useNavigate()
  const t = useT('today').install
  const f = useT('facebook').install
  // The iPhone's menu words stay English (iOS has no Khmer); marked so inside the Khmer interface.
  const osLang = useCourse() === 'en' ? 'en' : undefined
  const comes = bringsCookies()
  return (
    <div className={cn('flex flex-col gap-3.5', className)}>
      {hasProgress && !signedIn && (
        <div className="rounded-2xl bg-surface-2 px-3.5 py-3">
          <p className="text-[14px] text-fg/80">{comes ? f.syncFirst : t.freshLocal}</p>
          <button
            type="button"
            onClick={() => navigate('/settings#sync', { state: NAME_NOW })}
            className="mt-2.5 inline-flex h-10 items-center gap-2 rounded-full bg-surface px-4 text-[14px] font-semibold transition-colors hover:bg-bg"
          >
            <Cloud size={16} aria-hidden className="text-accent" />
            {t.turnOnSync}
          </button>
        </div>
      )}
      <ol className="flex flex-col gap-2.5 pl-[54px] text-[15px]">
        <Step n={1}>
          {t.tap} <Share size={16} aria-hidden className="mx-0.5 inline -translate-y-px text-accent" /> <span lang={osLang}>{t.share}</span>
          <span className="text-muted">{t.shareWhere}</span>
        </Step>
        <Step n={2}>
          {t.choose} <SquarePlus size={16} aria-hidden className="mx-0.5 inline -translate-y-px text-accent" />{' '}
          <span lang={osLang}>{t.addToHome}</span>
        </Step>
        <Step n={3}>{t.openThere}</Step>
      </ol>
      {hasProgress && signedIn && <p className="rounded-2xl bg-surface-2 px-3.5 py-2.5 text-[14px] text-fg/80">{comes ? f.accountComes : t.freshSignedIn}</p>}
    </div>
  )
}
