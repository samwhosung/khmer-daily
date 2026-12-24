// A recorder's link opens here: check phrases, or record your voice.
import { ListChecks, Mic } from 'lucide-react'
import { C } from './checkStrings'
import { S, type Bi } from './strings'
import { BiText } from './ui'

export type Task = 'check' | 'record'

export function Start({ name, onPick }: { name: string; onPick: (task: Task) => void }) {
  const row = (task: Task, icon: React.ReactNode, title: Bi, body: Bi) => (
    <button
      type="button"
      onClick={() => onPick(task)}
      className="flex w-full items-start gap-3.5 rounded-[var(--radius-card)] border border-line bg-surface p-4 text-left transition-transform active:scale-[0.98]"
    >
      <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-accent-fg">{icon}</span>
      <span className="min-w-0 flex-1">
        <BiText v={title} className="font-bold" km="text-[19px] leading-snug" en="text-[14px] font-semibold" />
        <BiText v={body} className="mt-1 text-muted" km="text-[14px] leading-relaxed" en="text-[12.5px]" />
      </span>
    </button>
  )
  return (
    <main className="mx-auto min-h-full w-full max-w-md px-4 pt-safe pb-10">
      <div className="pt-8 animate-rise">
        <h1>
          <BiText v={S.hello(name)} className="font-bold" km="text-[28px] leading-snug" en="text-[16px] font-semibold text-muted" />
        </h1>
        <p className="mt-3">
          <BiText v={C.thanks} km="text-[16px] leading-relaxed" en="mt-2 text-[13.5px] text-muted" />
        </p>
        <div className="mt-6 space-y-3">
          {row('check', <ListChecks size={24} />, C.check, C.checkBody)}
          {row('record', <Mic size={24} />, C.record, C.recordBody)}
        </div>
      </div>
    </main>
  )
}
