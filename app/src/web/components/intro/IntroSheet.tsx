import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Headphones, Mic, Play, Volume2 } from 'lucide-react'
import { ownWord } from '@shared/content'
import { SOUNDS_ON } from '../../lib/app'
import { useAudio } from '../../lib/audio'
import { cn } from '../../lib/cn'
import { useDeck } from '../../lib/content'
import { useCourse } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { closeIntro, introStore, openIntro } from '../../lib/intro'
import { useStore } from '../../lib/store'
import { TaskSign, type Task } from '../study/TaskHead'
import { Button } from '../ui/Button'
import { TAP_44 } from '../ui/PlayButton'
import { Sheet } from '../ui/Sheet'
import { CallingPanel } from './CallingPanel'
import { SPELLINGS } from './spellings'

/**
 * "How this works": a few tiny panels, for whoever wants to read (Today's "Quick guide",
 * Settings → Guide). A new person's first minute is FirstRun. The English course has no
 * romanization and no bong and oun, so it has two (a step past the end shows the last one).
 */
export function IntroSheet() {
  const { step } = useStore(introStore)
  const t = useT('intro')
  const { calling } = useT('people')
  const course = useCourse()
  const panels = [
    { title: t.kinds.title, body: <KindsPanel /> },
    { title: t.newCards.title, body: <NewCardsPanel /> },
    ...(course === 'en'
      ? []
      : [
          { title: t.spelling.title, body: <SpellingPanel /> },
          { title: calling.title, body: <CallingPanel /> },
        ]),
  ]
  const open = step !== null
  const current = Math.min(step ?? 0, panels.length - 1)
  const last = current === panels.length - 1
  // Whoever scrolled to the end of one panel starts the next at its top.
  const grid = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (open) grid.current?.parentElement?.scrollTo(0, 0)
  }, [open, current])

  return (
    <Sheet
      open={open}
      onClose={closeIntro}
      label={t.label}
      title={<span className="text-[13px] font-medium uppercase tracking-wider text-muted">{t.label}</span>}
      footer={
        <div className="flex flex-wrap items-center gap-x-2">
          <div className="-ml-1.5 flex items-center">
            {panels.map((p, i) => (
              <button
                key={i}
                type="button"
                aria-label={t.step(i + 1, panels.length, p.title)}
                aria-current={i === current ? 'step' : undefined}
                onClick={() => openIntro(i)}
                className="flex h-11 items-center px-1.5"
              >
                <span className={cn('block h-2 rounded-full transition-all duration-200', i === current ? 'w-6 bg-accent' : 'w-2 bg-line')} />
              </button>
            ))}
          </div>
          <div className="ml-auto flex gap-1">
            {!last && (
              <Button variant="ghost" onClick={closeIntro}>
                {t.skip}
              </Button>
            )}
            <Button onClick={() => (last ? closeIntro() : openIntro(current + 1))} icon={last ? undefined : <ArrowRight size={18} />} className="flex-row-reverse">
              {last ? t.gotIt : t.next}
            </Button>
          </div>
        </div>
      }
    >
      {/* All panels share one grid cell, so the sheet keeps the tallest one's height and never jumps. Not on a short screen: it scrolls
          there, and the shorter ones would end in an empty page. */}
      <div ref={grid} className="grid grid-cols-1">
        {panels.map((panel, i) => (
          <section
            key={i}
            aria-labelledby={`kd-intro-${i}`}
            aria-hidden={i !== current}
            inert={i !== current}
            className={cn('col-start-1 row-start-1 flex flex-col', i === current ? 'animate-fade' : 'invisible short:hidden')}
          >
            <h2 id={`kd-intro-${i}`} className="text-[22px] font-bold leading-tight tracking-tight short:text-[20px]">
              {panel.title}
            </h2>
            <div className="mt-4 flex flex-1 flex-col short:mt-3">{panel.body}</div>
          </section>
        ))}
      </div>
    </Sheet>
  )
}

// ---------------------------------------------------------------- 1. listen & say

/** A tiny version of the card's front, as it looks in a session. */
function MiniCard({ ctx, children, caption }: { ctx: string; children: ReactNode; caption: string }) {
  return (
    <div aria-hidden className="flex min-h-40 flex-col items-center gap-1.5 rounded-2xl bg-bg px-2 pb-3 pt-2.5 ring-1 ring-line short:min-h-34 tiny:min-h-30">
      {/* As in a session: the line sits right above the prompt, part of the question (decisions/0010). */}
      <span className="flex flex-1 flex-col items-center justify-center gap-1.5">
        <span className="max-w-full truncate text-[12px] text-fg">{ctx}</span>
        {children}
      </span>
      <span className="text-[12px] text-muted">{caption}</span>
    </div>
  )
}

function KindTile({ task, title, children, demo }: { task: Task; title: string; children: ReactNode; demo: ReactNode }) {
  return (
    <div className="row-span-2 grid grid-cols-1 grid-rows-subgrid gap-3 rounded-card bg-surface-2 p-3">
      {demo}
      <div className="px-1 pb-1">
        <div className="flex items-center gap-1.5 text-[16px] font-semibold">
          <TaskSign task={task} className="size-5 [--kd-field:var(--kd-surface-2)] [--kd-mark:var(--kd-accent)]" /> {title}
        </div>
        <p className="mt-0.5 text-[14px] leading-snug text-muted">{children}</p>
      </div>
    </div>
  )
}

function KindsPanel() {
  const t = useT('intro').kinds
  return (
    // Two rows for both, so that the words under the cards start at the same height.
    <div className="grid grid-cols-2 gap-x-3 max-[339px]:grid-cols-1 max-[339px]:gap-y-3">
      <KindTile
        task="listen"
        title={t.listen}
        demo={
          <MiniCard ctx={t.listenCtx} caption={t.listenCaption}>
            <span className="flex size-14 items-center justify-center rounded-full bg-fg text-bg">
              <Play size={22} fill="currentColor" className="translate-x-[6%]" />
            </span>
          </MiniCard>
        }
      >
        {t.listenBody}
      </KindTile>
      <KindTile
        task="say"
        title={t.say}
        demo={
          <MiniCard ctx={t.sayCtx} caption={t.sayCaption}>
            <span className="text-[21px] font-semibold tracking-tight">{t.sayFront}</span>
          </MiniCard>
        }
      >
        {t.sayBody}
      </KindTile>
    </div>
  )
}

// ---------------------------------------------------------------- 2. new cards

function Step({ n, label, children }: { n: number; label: string; children: ReactNode }) {
  return (
    <li className="flex flex-1 flex-col items-center gap-2 text-center">
      <span className="flex h-14 items-center justify-center">{children}</span>
      <span className="text-[14px] font-semibold">
        <span className="sr-only">{n}. </span>
        {label}
      </span>
    </li>
  )
}

const Arrow = () => (
  <li aria-hidden className="flex h-14 items-center text-faint max-[259px]:hidden">
    <ArrowRight size={16} />
  </li>
)

function NewCardsPanel() {
  const t = useT('intro').newCards
  return (
    <div className="flex flex-col gap-5">
      <p className="text-[16px] leading-relaxed text-muted">{t.body}</p>
      <ol className="flex items-start gap-1 rounded-card bg-surface-2 px-2 py-5">
        <Step n={1} label={t.listen}>
          <span className="flex size-12 items-center justify-center rounded-full bg-surface text-accent ring-1 ring-line">
            <Volume2 size={20} />
          </span>
        </Step>
        <Arrow />
        <Step n={2} label={t.say}>
          <span className="flex size-12 items-center justify-center rounded-full bg-surface text-accent ring-1 ring-line">
            <Mic size={20} />
          </span>
        </Step>
        <Arrow />
        <Step n={3} label={t.tapNext}>
          <span className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-fg">
            <ArrowRight size={20} />
          </span>
        </Step>
      </ol>
      <p className="flex gap-3 rounded-2xl px-1 text-[15px] leading-relaxed text-muted">
        <span aria-hidden>🔁</span>
        <span>{t.comesBack}</span>
      </p>
    </div>
  )
}

// ---------------------------------------------------------------- 3. romanization

function SoundRow({ r, like, ex, audio }: { r: string; like: string; ex: string; audio?: string }) {
  const { playing, play } = useAudio(audio ?? '')
  const t = useT('intro').spelling
  const body = (
    <>
      <span className="w-9 shrink-0 text-[19px] font-bold leading-none tracking-tight text-accent">{r}</span>
      <span className="min-w-0 flex-1 text-[15px] leading-snug">
        {like.split(/[[\]]/).map((s, i) => (i % 2 ? <b key={i} className="font-semibold text-fg">{s}</b> : s))}
      </span>
      <span className="shrink-0 text-[14px] font-semibold text-accent/90">{ex}</span>
      {audio && (
        <span aria-hidden className={cn('flex size-6 shrink-0 items-center justify-center rounded-full', playing ? 'bg-accent text-accent-fg' : 'bg-surface-2 text-muted')}>
          {playing ? <Volume2 size={13} /> : <Play size={11} fill="currentColor" className="translate-x-[8%]" />}
        </span>
      )}
    </>
  )
  const row = 'flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left short:min-h-9 tiny:min-h-8'
  return (
    <li>
      {audio ? (
        <button type="button" onClick={() => void play()} aria-label={t.hear(r, ex.split(',')[0])} className={cn(row, 'transition-colors hover:bg-surface-2 active:bg-surface-2')}>
          {body}
        </button>
      ) : (
        <div className={row}>{body}</div>
      )}
    </li>
  )
}

function SpellingPanel() {
  const { deck } = useDeck()
  const t = useT('intro').spelling
  const { toSounds } = useT('stumbles')
  return (
    <div className="flex flex-col">
      <ul className="-mx-2 -mt-1 text-muted">
        {SPELLINGS.map((s) => (
          <SoundRow key={s.r} r={s.r} like={s.like} ex={s.ex} audio={deck ? ownWord(deck, deck.lexicon[s.km]) : undefined} />
        ))}
      </ul>
      <div className="mt-3 flex items-center gap-3 rounded-2xl bg-accent-soft px-4 py-3 text-[15px] font-medium short:mt-2 short:py-2.5">
        <Headphones size={20} className="shrink-0 text-accent" aria-hidden />
        <p>
          {t.trust}{' '}
          {SOUNDS_ON && !!deck?.sounds?.length && (
            <Link to="/sounds" onClick={closeIntro} className={cn(TAP_44, 'inline-block font-semibold text-accent underline-offset-2 hover:underline')}>
              {toSounds}
            </Link>
          )}
        </p>
      </div>
    </div>
  )
}
