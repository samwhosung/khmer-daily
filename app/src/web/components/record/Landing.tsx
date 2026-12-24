// Record mode, first visit: who this is for, four tips, and a microphone test.
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Hand, Mic, Play, RotateCcw, Ruler, Smile, VolumeX } from 'lucide-react'
import { cn } from '../../lib/cn'
import type { RecordEngine, Take, TakePlayer } from './engine'
import { S, warningText } from './strings'
import { BiButton, BiText, Elapsed, MicHelp, RecordButton, useEngine, usePlayer } from './ui'

const TIP_ICONS = { quiet: VolumeX, distance: Ruler, natural: Smile, tap: Hand } as const

export function Tips() {
  return (
    <ul className="space-y-3">
      {S.tips.map((t) => {
        const Icon = TIP_ICONS[t.icon]
        return (
          <li key={t.icon} className="flex gap-3 rounded-[var(--radius-card)] bg-surface p-3.5">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
              <Icon size={20} />
            </span>
            <div className="min-w-0 space-y-1">
              <BiText v={t.title} className="font-semibold" km="text-[16px] leading-snug" en="text-[13px] font-medium" />
              <BiText v={t.body} className="text-muted" km="text-[14px]" en="text-[12.5px]" />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** Tap, say anything, hear it back. Calls onDone when they're happy (or skip). */
export function MicTest({ engine, player, onDone }: { engine: RecordEngine; player: TakePlayer; onDone: () => void }) {
  const snap = useEngine(engine)
  const playing = usePlayer(player)
  const [take, setTake] = useState<Take | null>(null)
  const takeRef = useRef<Take | null>(null)
  useEffect(() => () => void (takeRef.current && URL.revokeObjectURL(takeRef.current.url)), [])

  const record = async () => {
    player.prime()
    player.stop()
    if (takeRef.current) URL.revokeObjectURL(takeRef.current.url)
    takeRef.current = null
    setTake(null)
    const t = await engine.start()
    if (!t) return
    takeRef.current = t
    setTake(t)
    void player.play(t.url)
  }

  if (snap.state === 'error' && snap.error)
    return (
      <MicHelp
        error={snap.error}
        onRetry={() => {
          engine.clearError()
          void record()
        }}
      />
    )

  const recording = snap.state === 'recording'
  return (
    <div className="rounded-[var(--radius-card)] bg-surface p-4">
      <BiText v={S.micTest} className="font-semibold" km="text-[17px]" en="text-[13px] font-medium" />
      {!take ? (
        <>
          <BiText v={S.micTestHow} className="mt-1 text-muted" km="text-[14px]" en="text-[12.5px]" />
          <div className="mt-5 flex flex-col items-center gap-2 pb-1">
            <RecordButton engine={engine} onRecord={() => void record()} size="md" />
            <div className="h-10 text-center text-[14px]" aria-live="polite">
              {recording ? (
                <span className="flex flex-col items-center">
                  <BiText v={S.speakNow} className="items-center font-semibold text-again" />
                  {snap.startedAt != null && <Elapsed from={snap.startedAt} className="text-[12px] text-muted" />}
                </span>
              ) : snap.state === 'asking' ? (
                <BiText v={S.asking} className="items-center text-muted" />
              ) : (
                <BiText v={S.tapToRecord} className="items-center text-muted" />
              )}
            </div>
          </div>
        </>
      ) : (
        <>
          <BiText v={S.micListen} className="mt-1 text-muted" km="text-[14px]" en="text-[12.5px]" />
          {take.warnings.map((w) => (
            <div key={w} className="mt-3 rounded-xl bg-hard-soft px-3 py-2 text-[14px] text-fg">
              <BiText v={warningText(w)} en="text-[12px]" />
            </div>
          ))}
          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => void player.play(take.url)}
              aria-label={`${S.playBack.km} · ${S.playBack.en}`}
              className={cn('inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-surface-2 text-fg active:bg-line', playing && 'animate-pulse-ring')}
            >
              <Play size={22} fill="currentColor" className="translate-x-[6%]" />
            </button>
            <BiButton v={S.micAgain} icon={<RotateCcw size={18} />} onClick={() => void record()} className="px-4" />
          </div>
          <BiButton v={S.micGood} variant="primary" icon={<ArrowRight size={20} />} onClick={onDone} className="mt-3 w-full" />
        </>
      )}
    </div>
  )
}

export function Landing({ name, engine, player, onStart }: { name: string; engine: RecordEngine; player: TakePlayer; onStart: () => void }) {
  return (
    <main className="mx-auto min-h-full w-full max-w-md px-4 pt-safe pb-10">
      <div className="pt-8 animate-rise">
        <span className="inline-flex size-14 items-center justify-center rounded-full bg-accent text-accent-fg">
          <Mic size={28} />
        </span>
        <h1 className="mt-4">
          <BiText v={S.hello(name)} className="font-bold" km="text-[28px] leading-snug" en="text-[16px] font-semibold text-muted" />
        </h1>
        <p className="mt-3">
          <BiText v={S.intro} km="text-[16px] leading-relaxed" en="mt-2 text-[13.5px] text-muted" />
        </p>
      </div>
      <h2 className="mt-7 mb-3">
        <BiText v={S.tipsTitle} className="font-semibold" km="text-[17px]" en="text-[13px] font-medium text-muted" />
      </h2>
      <Tips />
      {/* Right above the button that starts it: recording is the yes. */}
      <section className="mt-6 rounded-[var(--radius-card)] border border-line p-4">
        <h2>
          <BiText v={S.consentTitle} className="font-semibold" km="text-[17px]" en="text-[13px] font-medium text-muted" />
        </h2>
        {S.consent.map((c) => (
          <p key={c.en} className="mt-2.5">
            <BiText v={c} km="text-[15px] leading-relaxed" en="mt-1 text-[13px] text-muted" />
          </p>
        ))}
      </section>
      <div className="mt-4">
        <MicTest engine={engine} player={player} onDone={onStart} />
      </div>
      <div className="mt-3 text-center">
        <button type="button" onClick={onStart} className="min-h-12 px-4 text-[13px] text-muted underline-offset-2 active:underline">
          <BiText v={S.skipTest} inline />
        </button>
      </div>
    </main>
  )
}
