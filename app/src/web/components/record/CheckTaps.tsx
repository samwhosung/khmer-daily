// "Check phrases", answered with taps alone (decisions/0022): "Which one do people say?", and what isn't right about
// a phrase. Whoever checks reads Khmer, maybe slowly, and little or no English: nothing here needs a keyboard.
import type { ReactNode, Ref } from 'react'
import { choices, type CheckItem, otherWays, sentence, textOf, type Way } from '@shared/checkQueue'
import { REASONS } from '@shared/checks'
import { cn } from '../../lib/cn'
import { useTapGuard } from '../ui/ActionBar'
import type { Given } from './Check'
import { C, REASON_TEXT } from './checkStrings'
import type { Bi } from './strings'
import { BiText } from './ui'

const CHOSEN = 'ring-2 ring-fg ring-offset-2 ring-offset-bg'
type Tap = ReturnType<typeof useTapGuard>

/** A big button with a whole Khmer sentence. */
function WayButton({ way, chosen, ...tap }: { way: Way; chosen: boolean } & ReturnType<Tap>) {
  return (
    <button
      type="button"
      lang="km"
      aria-pressed={chosen}
      {...tap}
      className={cn(
        'min-h-14 w-full rounded-2xl border border-line bg-surface px-4 py-2.5 text-left font-semibold leading-relaxed break-words whitespace-pre-line select-none transition-colors active:bg-accent-soft',
        way.km.length > 45 ? 'text-[17px]' : 'text-[20px]',
        chosen && CHOSEN,
      )}
    >
      {way.km}
    </button>
  )
}

/** Under them, smaller: three fit side by side, unless the text is big. */
function SmallButton({ v, chosen, ...tap }: { v: Bi; chosen: boolean } & ReturnType<Tap>) {
  return (
    <button
      type="button"
      aria-pressed={chosen}
      {...tap}
      className={cn('min-h-12 flex-auto rounded-full bg-surface-2 px-2.5 py-1.5 font-semibold whitespace-nowrap select-none transition-colors active:bg-line', chosen && CHOSEN)}
    >
      <BiText v={v} className="items-center leading-tight" km="text-[14.5px]" en="text-[11.5px] font-medium" />
    </button>
  )
}

/** Our question or the situation: the Khmer, and the English under it for whoever reads that. */
export const AskText = ({ item, km }: { item: CheckItem; km: string }) =>
  item.askKm ? <BiText v={{ km: item.askKm, en: item.ask ?? '' }} km={cn('break-words leading-relaxed', km)} en="mt-0.5 text-[12.5px] text-muted" /> : <span className={cn('block break-words leading-relaxed', km)}>{item.ask}</span>

/** Who says it, or to whom, where that changes the Khmer. */
export const WhoSays = ({ item: { learner, heard, title }, className }: { item: CheckItem; className: string }) =>
  learner ? <BiText v={(title ? C.youAre : heard ? C.toSomeone : C.bySomeone)[learner]} inline className={cn('block text-[13px] text-muted', className)} /> : null

interface Props {
  item: CheckItem
  before?: Given
  heading: Ref<HTMLHeadingElement>
  /** Changes with everything new on screen (useTapGuard). */
  step: string
  onAnswer: (g: Given) => void
}

/** The situation, and whole sentences to choose from: nothing says which one is ours. */
export function Which({ item, before, heading, step, onAnswer, onNone, children }: Props & { onNone: () => void; children: ReactNode }) {
  const tap = useTapGuard(step)
  const ways = choices(item)
  const [{ en }, answer] = item.lines
  const all = before?.verdict === 'ok' && before.why === 'all'
  const isIt = (w: Way) => (w.theirs ? before?.theirs === w.theirs : before?.verdict === 'ok' && !all)
  const none = before?.verdict === 'change' && !ways.some(isIt)
  // Not where it says the same as one of the sentences.
  const [reply, said] = [answer && sentence(answer.km), ways.map((w) => sentence(w.km))]
  const tells = !!reply && !said.some((s) => s.includes(reply) || reply.includes(s))
  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="outline-none">
        <AskText item={item} km="text-[18px]" />
        <span lang="en" className="mt-1 block text-[14px] text-muted">
          “{en}”
        </span>
        {tells && <BiText v={C.theyAnswer(answer.km, answer.en)} className="mt-1.5" km="break-words text-[16px] leading-relaxed" en="text-[12.5px] text-muted" />}
        <WhoSays item={item} className="mt-1 font-normal" />
        <BiText v={C.which} className="mt-3 font-bold" km="text-[20px]" en="text-[12.5px] font-medium text-muted" />
      </h1>
      <div className="mt-2 flex flex-col gap-2.5">
        {ways.map((w) => (
          <WayButton key={w.km} way={w} chosen={isIt(w)} {...tap(() => onAnswer(w.theirs ? { verdict: 'change', theirs: w.theirs } : { verdict: 'ok' }))} />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <SmallButton v={ways.length > 2 ? C.allFine : C.bothFine} chosen={all} {...tap(() => onAnswer({ verdict: 'ok', why: 'all' }))} />
        <SmallButton v={C.none} chosen={none} {...tap(onNone)} />
        <SmallButton v={C.unsure} chosen={before?.verdict === 'unsure'} {...tap(() => onAnswer({ verdict: 'unsure' }))} />
      </div>
      {children}
    </>
  )
}

/**
 * After "Not quite" and "None of these", one tap of many: another way to say it (those they have just turned down only
 * stand there to be read), "I'd say it another way" without saying how, or what is wrong.
 */
export function NotRight({ item, before, heading, step, onAnswer, onWrite, noneOfThem }: Props & { onWrite: () => void; noneOfThem: boolean }) {
  const tap = useTapGuard(step)
  const ways = noneOfThem ? [] : otherWays(item)
  const { km, en } = textOf(item.lines)
  const title = (v: Bi) => <BiText v={v} className="font-bold" km="text-[18px]" en="text-[12.5px] font-medium text-muted" />
  const another = before?.verdict === 'change' && !before.why && !before.theirs && !before.comment
  const row = 'flex min-h-13 w-full items-center px-4 py-1.5 text-left select-none active:bg-surface-2'
  return (
    <>
      <div className="mb-3 break-words rounded-xl bg-surface-2 px-3.5 py-2">
        {noneOfThem && <AskText item={item} km="mb-1 text-[14px] text-muted" />}
        {(noneOfThem ? choices(item).map((w) => w.km) : [km]).map((text) => (
          <p key={text} lang="km" className="line-clamp-4 whitespace-pre-line text-[17px] leading-relaxed">
            {text}
          </p>
        ))}
        <p lang="en" className="mt-0.5 line-clamp-2 whitespace-pre-line text-[13px] text-muted">
          {noneOfThem ? item.lines[0].en : en}
        </p>
      </div>
      <h1 ref={heading} tabIndex={-1} className="outline-none">
        {title(C.how)}
      </h1>
      <div className="mt-2 mb-4 flex flex-col gap-2.5">
        {ways.map((w) => (
          <WayButton key={w.km} way={w} chosen={before?.theirs === w.theirs} {...tap(() => onAnswer({ verdict: 'change', theirs: w.theirs }))} />
        ))}
        <button type="button" aria-pressed={another} {...tap(() => onAnswer({ verdict: 'change' }))} className={cn('min-h-14 w-full rounded-2xl border border-line bg-surface px-4 py-2 text-left font-semibold select-none active:bg-accent-soft', another && CHOSEN)}>
          <BiText v={C.another} km="text-[18px]" en="text-[12px] font-medium text-muted" />
        </button>
      </div>
      <h2>{title(noneOfThem ? C.wrongAll : C.wrong)}</h2>
      <ul className="mt-2 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {REASONS.map((why) => (
          <li key={why}>
            <button type="button" aria-pressed={before?.why === why} {...tap(() => onAnswer({ verdict: 'change', why }))} className={cn(row, before?.why === why && 'bg-surface-2')}>
              <BiText v={REASON_TEXT[why]} className="font-medium leading-snug" km="text-[17px]" en="text-[12px] text-muted" />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" {...tap(onWrite)} className="mt-2 mb-3 min-h-11 text-[14px] text-muted active:underline">
        <BiText v={C.write} inline />
      </button>
    </>
  )
}
