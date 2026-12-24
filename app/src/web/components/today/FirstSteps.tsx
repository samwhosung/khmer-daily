import { useT } from '../../lib/i18n'
import { openIntro } from '../../lib/intro'
import { Card, SectionTitle } from '../ui/Card'

/** How it works, all of the first study day. From the second one on his week stands there. */
export function FirstSteps() {
  const t = useT('today').steps
  const { off, offSub } = useT('trust')
  const steps = [
    { emoji: '🎧', title: t.listen, sub: t.listenSub },
    { emoji: '🗣️', title: t.say, sub: t.saySub },
    { emoji: '🔁', title: t.back, sub: t.backSub },
    { emoji: '🚩', title: off, sub: offSub },
  ]
  return (
    <section>
      <SectionTitle
        action={
          <button
            type="button"
            onClick={() => openIntro(0)}
            className="-my-2 inline-flex min-h-9 items-center text-right rounded-full px-3 text-[14px] font-medium text-accent transition-colors hover:bg-accent-soft"
          >
            {t.guide}
          </button>
        }
      >
        {t.title}
      </SectionTitle>
      <Card className="flex flex-col gap-4 px-4 py-4">
        {steps.map((s) => (
          <div key={s.title} className="flex items-start gap-3.5">
            <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[20px]">
              {s.emoji}
            </span>
            <div className="pt-0.5">
              <div className="text-[16px] font-semibold">{s.title}</div>
              <div className="text-[14px] text-muted">{s.sub}</div>
            </div>
          </div>
        ))}
      </Card>
    </section>
  )
}
