import { LoaderCircle } from 'lucide-react'
import type { HelpInfo } from '@shared/checks'
import { otherAppUrl } from '../../lib/course'
import { helpedWith } from '../../lib/helper'
import { C } from '../record/checkStrings'
import type { Bi } from '../record/strings'
import { BiButton, BiText } from '../record/ui'
import { anyChecked, H } from './strings'

/** What this is and one button, on the first screen of a small phone with big text too; who wrote the phrases and the numbers are below it. */
export function HelpLanding({ info, asked, busy, problem, onStart }: { info: HelpInfo | null; asked: boolean; busy: boolean; problem: Bi | null; onStart: () => void }) {
  const helped = asked ? 0 : helpedWith()
  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col px-5 pt-safe pb-8">
      <p className="flex items-center gap-2 pt-4 text-[15px] font-semibold" lang="en">
        <img src="/favicon.svg" alt="" width={28} height={28} /> Say Khmer
      </p>
      <h1 className="mt-4">
        <BiText v={asked ? H.titleAsked : H.title} className="font-bold" km="text-[26px] leading-snug" en="mt-1 text-[16px] font-semibold text-muted" />
      </h1>
      <p className="mt-3">
        <BiText v={asked ? H.howAsked : helped ? H.helped(helped) : H.how} className="font-semibold" km="text-[16px] leading-relaxed" en="mt-1 text-[13px] font-medium text-muted" />
      </p>
      <BiButton v={asked ? H.see : helped ? H.goOn : H.start} variant="primary" icon={busy && <LoaderCircle size={20} className="animate-spin" />} className="mt-5 w-full" aria-busy={busy} onClick={onStart} />
      {problem && (
        <p role="alert" className="mt-3 rounded-xl bg-again-soft px-3.5 py-2.5">
          <BiText v={problem} km="text-[15px]" en="text-[12.5px]" />
        </p>
      )}
      <p className="mt-5">
        <BiText v={C.thanks} km="text-[16px] leading-relaxed" en="mt-1 text-[13px] text-muted" />
      </p>
      <p className="mt-3 text-muted">
        <BiText v={H.consent} km="text-[13.5px] leading-relaxed" en="text-[12px]" />
      </p>
      <div className="mt-3 text-muted">
        <BiText v={H.whoSees} km="text-[13.5px] leading-relaxed" en="text-[12px]" />
        {/* Say English's: that one is in Khmer. */}
        <a href={`${otherAppUrl()}privacy`} className="inline-flex min-h-11 items-center underline underline-offset-4">
          <BiText v={H.privacy} inline className="text-[13.5px]" />
        </a>
      </div>
      {info && <Numbers info={info} helped={helpedWith() > 0} />}
      {!!info?.thanks.length && (
        <section className="mt-6">
          <h2>
            <BiText v={H.thanksTo} className="font-semibold" km="text-[15px]" en="text-[12.5px] font-medium text-muted" />
          </h2>
          <p className="mt-1 text-[15px] leading-relaxed">{info.thanks.join(' · ')}</p>
        </section>
      )}
      <nav className="mt-6 flex flex-col border-t border-line pt-3">
        <a href={otherAppUrl()} className="flex min-h-11 items-center py-1 font-medium text-accent">
          <BiText v={H.learn} km="text-[15px]" en="text-[12.5px]" />
        </a>
        {/* Answered right here: /about is a long page in English. */}
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center py-1 font-medium text-accent">
            <BiText v={H.what} km="text-[15px]" en="text-[12.5px]" />
          </summary>
          <p className="pt-1 pb-2">
            <BiText v={H.whatIs} km="text-[15px] leading-relaxed" en="mt-1 text-[12.5px] text-muted" />
          </p>
        </details>
      </nav>
    </main>
  )
}

/** How much is checked, app by app, in steps that can be reached. Nothing while nobody has counted. */
function Numbers({ info: { counts }, helped }: { info: HelpInfo; helped: boolean }) {
  const apps = (['km', 'en'] as const).filter((c) => counts[c])
  if (!apps.length) return null
  const started = apps.filter((c) => anyChecked(counts[c]))
  if (!started.length && helped) return null // they aren't "one of the first" any more
  return (
    <section className="mt-6 rounded-[var(--radius-card)] bg-surface p-4">
      {!started.length ? (
        <BiText v={H.none} km="text-[15px] leading-relaxed" en="mt-1 text-[12.5px] text-muted" />
      ) : (
        <>
          <h2>
            <BiText v={H.counts} className="font-semibold" km="text-[15px]" en="text-[12.5px] font-medium text-muted" />
          </h2>
          {started.map((c) => {
            const { emergency, first, all } = counts[c]!
            return (
              <div key={c} className="mt-3">
                <h3 lang="en" className="text-[13px] font-semibold text-muted">
                  {c === 'km' ? 'Say Khmer' : 'Say English'}
                </h3>
                <ul className="mt-1 space-y-1.5 tabular-nums">
                  {[emergency && H.emergency(emergency), H.first(first), H.all(all)].map(
                    (v) =>
                      v && (
                        <li key={v.en}>
                          <BiText v={v} km="text-[15px]" en="text-[12px] text-muted" />
                        </li>
                      ),
                  )}
                </ul>
              </div>
            )
          })}
        </>
      )}
    </section>
  )
}
