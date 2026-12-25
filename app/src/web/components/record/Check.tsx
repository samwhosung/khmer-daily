// "Check phrases" (/record/<token>?do=check, and /help): one text at a time, answered with a tap or two. Works for both apps' phrases, whatever the address. What there is to tap is in CheckTaps.tsx. Answers go up in the background (uploads.ts).
import { useEffect, useMemo, useRef, useState } from 'react'
import { Check as CheckIcon, ChevronLeft, LoaderCircle, PartyPopper, RefreshCw, Volume2, X } from 'lucide-react'
import { CHECK_LIMITS, type CheckInput, type CheckState, type Verdict } from '@shared/checks'
import { audioUrl, deckFile, type Course, type Deck } from '@shared/content'
import { buildCheckItems, leftToCheck, otherWays, textOf, type CheckItem } from '@shared/checkQueue'
import { answeredToday, countChecks } from '../../lib/checkCount'
import { cn } from '../../lib/cn'
import { getChecks } from '../../lib/recordApi'
import { usePhoneBack } from '../../lib/usePhoneBack'
import { useTapGuard } from '../ui/ActionBar'
import { Segmented } from '../ui/Segmented'
import { C } from './checkStrings'
import { AskText, NotRight, Which, WhoSays } from './CheckTaps'
import type { TakePlayer } from './engine'
import { S, type Bi } from './strings'
import { BiButton, BiText, biLabel, RoundIcon, UploadBadge, usePlayer, useUploads } from './ui'
import type { UploadQueue } from './uploads'

const FILES: Record<Course, string[]> = { km: [deckFile('km'), deckFile('km', 'woman')], en: [deckFile('en')] }

const loadDecks = (course: Course) =>
  Promise.all(
    FILES[course].map(async (file) => {
      const res = await fetch(`/content/${file}`, { cache: 'no-cache' })
      if (!res.ok) throw new Error(`${file}: ${res.status}`)
      return (await res.json()) as Deck
    }),
  )

export type Given = Pick<CheckInput, 'verdict' | 'why' | 'theirs' | 'comment'>

/** An answer as the server gets it. */
export const checkInput = (item: CheckItem, given: Given): CheckInput => ({ noteId: item.noteId, ...textOf(item.lines), ...(item.ask && { ask: item.ask }), ...given })

/** Which app's phrases. */
export const AppSwitch = ({ value, onChange }: { value: Course; onChange: (c: Course) => void }) => (
  <Segmented<Course>
    label={biLabel(C.app)}
    value={value}
    onChange={onChange}
    className="flex w-full"
    options={[
      { value: 'km', label: <BiText v={C.khmer} inline /> },
      { value: 'en', label: <BiText v={C.english} inline /> },
    ]}
  />
)

export function Check({ token, adult, player, queue, onLeave }: { token: string; adult: boolean; player: TakePlayer; queue: UploadQueue; onLeave: () => void }) {
  const [course, setCourse] = useState<Course>('km')
  const [state, setState] = useState<CheckState | null>(null)
  const [decks, setDecks] = useState<Partial<Record<Course, Deck[]>>>({})
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    getChecks(token).then(
      (s) => {
        // What's still waiting to be sent counts as answered.
        const waiting = queue.waitingChecks().map((p) => [p.key, { verdict: p.check.verdict, at: p.at }] as const)
        if (alive) setState({ ...s, mine: { ...s.mine, ...Object.fromEntries(waiting) } })
      },
      () => alive && setFailed(true),
    )
    return () => void (alive = false)
  }, [token, queue, attempt])

  const missing = !decks[course]
  useEffect(() => {
    if (!missing) return
    let alive = true
    loadDecks(course).then(
      (d) => alive && setDecks((all) => ({ ...all, [course]: d })),
      () => alive && setFailed(true),
    )
    return () => void (alive = false)
  }, [course, missing, attempt])

  const answered = (item: CheckItem, given: Given) => {
    queue.addCheck(item.key, checkInput(item, given))
    setState((s) => s && { ...s, mine: { ...s.mine, [item.key]: { verdict: given.verdict, at: Date.now() } } })
  }

  const loaded = decks[course]
  const change = (c: Course) => {
    player.stop()
    setFailed(false)
    setCourse(c)
  }
  const top = <AppSwitch value={course} onChange={change} />

  if (state && loaded)
    return (
      <Run
        key={course}
        course={course}
        list={() => leftToCheck(buildCheckItems(course, loaded, state.questions, adult, state.ways, state.when), state)}
        mine={state.mine}
        player={player}
        queue={queue}
        onAnswer={answered}
        onLeave={onLeave}
        top={top}
      />
    )
  return (
    <Loading
      failed={failed}
      onRetry={() => {
        setFailed(false)
        setAttempt((a) => a + 1)
      }}
      onLeave={onLeave}
      top={top}
    />
  )
}

/** Until the phrases are there, or why they aren't. */
export function Loading({ failed, onRetry, onLeave, top }: { failed: boolean; onRetry: () => void; onLeave: () => void; top?: React.ReactNode }) {
  return (
    <main className="mx-auto flex h-dvh w-full max-w-md flex-col px-4 pt-safe">
      <div className="py-2">
        <RoundIcon v={S.back} onClick={onLeave}>
          <ChevronLeft size={24} />
        </RoundIcon>
      </div>
      {top}
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        {failed ? (
          <>
            <BiText v={S.loadFailed} className="items-center" km="text-[17px]" en="text-[13px] text-muted" />
            <BiButton
              v={S.retry}
              variant="primary"
              className="mt-6"
              icon={<RefreshCw size={18} />}
              onClick={onRetry}
            />
          </>
        ) : (
          <>
            <LoaderCircle size={32} className="animate-spin text-accent" />
            <BiText v={S.loading} className="mt-3 items-center text-muted" en="text-[12px]" />
          </>
        )}
      </div>
    </main>
  )
}

interface RunProps {
  course: Course
  /** What to go through: read once, when the screen opens. */
  list: () => CheckItem[]
  mine: CheckState['mine']
  player: TakePlayer
  queue: UploadQueue
  onAnswer: (item: CheckItem, given: Given) => void
  onLeave: () => void
  /** The switch between the two apps. On /help it's only offered under the thank-you. */
  top: React.ReactNode
  /** /help: where in its round the text at `at` is, of how many. "Thank you" comes by itself after the last. `before`: answered today when the screen opened. */
  place?: (at: number, before: number) => [n: number, of: number]
  /** Then the list goes on behind its end. */
  onEnd?: () => void
  /** /help: what their answers are good for. */
  restWords?: (answers: Given[]) => Bi | null
  /** The first button there, if there is something better to do than to go on. */
  restFirst?: (answers: Given[]) => React.ReactNode
  /** Under that thank-you. */
  restNote?: React.ReactNode
  /** Said in place of the recorder's words, whose link came from somebody they know. */
  words?: Partial<Pick<typeof C, 'goOn' | 'refused' | 'doneBody'>>
}

export function Run({ course, list, mine, player, queue, onAnswer, onLeave, top, place, onEnd, restWords, restFirst, restNote, words }: RunProps) {
  const { goOn, refused, doneBody } = { ...C, ...words }
  /** On /help, where people come for a minute: nothing beside the question that they'd wonder about. */
  const few = !!place
  // The list stays as it was when the screen opened, so a step back finds the phrase again.
  const [items] = useState(list)
  const [at, setAt] = useState(0)
  const [given, setGiven] = useState<Record<string, Given>>({})
  /** Then what isn't right, and only for who likes to, a field to write in. */
  const [step, setStep] = useState<'ask' | 'wrong' | 'write'>('ask')
  const [resting, setResting] = useState(false)
  const uploads = useUploads(queue)
  const counts = useMemo(() => countChecks(mine), [mine])
  /** Every answer is one to whoever gave it, "not sure" too. */
  const answered = answeredToday(Object.values(mine)).length
  const [atStart] = useState(answered)
  const item: CheckItem | undefined = items[at]
  const heading = useRef<HTMLHeadingElement>(null)
  const screen = useRef<HTMLElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const shown = `${at}:${step}:${resting}`
  const tap = useTapGuard(shown)
  const drafts = useRef<Record<string, Draft>>({})
  usePhoneBack(step !== 'ask', () => {
    setStep(step === 'write' ? 'wrong' : 'ask')
    return step === 'write'
  })

  // A new phrase, what isn't right about it, or the end: from its top, and read out (the first one only on /help, where a tap
  // on Start led to it). The field takes the focus itself.
  const first = useRef(true)
  useEffect(() => {
    if (step === 'write') return
    screen.current?.scrollTo(0, 0)
    scroller.current?.scrollTo(0, 0)
    if (!first.current || few) heading.current?.focus({ preventScroll: true })
    first.current = false
  }, [at, step, resting, few])

  // Back to the start page, or the other app's phrases: the voice doesn't go on.
  useEffect(() => () => player.stop(), [player])

  const go = (to: number) => {
    player.stop()
    setStep('ask')
    setAt(to)
  }
  const answer = (g: Given) => {
    if (!item) return
    onAnswer(item, g)
    setGiven((all) => ({ ...all, [item.key]: g }))
    // One changed on a step back isn't another one.
    const [n, of] = place?.(at, atStart) ?? [0, 1]
    if (!given[item.key] && n === of) setResting(true)
    go(at + 1)
  }

  const problem = uploads.revoked ? C.revoked : uploads.held ? refused : null
  const alert = problem && (
    <div role="alert" className="mt-2 rounded-xl bg-again-soft px-3 py-2 text-[14px]">
      <BiText v={problem} en="text-[12px]" />
    </div>
  )

  const over = !item && items.length > 0 && !resting
  useEffect(() => {
    if (over) onEnd?.()
  }, [over, onEnd])
  if (over && onEnd) return <Loading failed={false} onRetry={onEnd} onLeave={onLeave} top={top} />

  const leave = item || resting || !at ? onLeave : () => go(at - 1)
  const thanksFor = restWords?.(Object.values(given))
  const firstButton = restFirst?.(Object.values(given))
  if (resting || !item)
    return (
      <main className="mx-auto flex h-dvh w-full max-w-md flex-col items-center overflow-y-auto px-6 pt-safe text-center">
        {/* All of this app's are checked: the other app's may not be. */}
        {!item && !few && <div className="w-full pt-3">{top}</div>}
        {few && (
          <div className="-mx-2 self-start py-2">
            <RoundIcon v={S.back} {...tap(leave)}>
              <ChevronLeft size={24} />
            </RoundIcon>
          </div>
        )}
        <PartyPopper size={44} className="mt-auto box-content shrink-0 pt-4 text-accent" />
        <h1 ref={heading} tabIndex={-1} className="mt-4 outline-none">
          <BiText v={item || resting ? C.thankYou : C.allDone} className="items-center font-bold" km="text-[26px]" en="text-[16px] font-semibold text-muted" />
        </h1>
        {/* Above "You can close this page": with big text it would be out of sight below that. */}
        {firstButton && <div className="mt-4">{firstButton}</div>}
        <p className="mt-3">
          <BiText v={doneBody(few ? answered : counts.today)} className="items-center" km="text-[16px] leading-relaxed" en="mt-1 text-[13.5px] text-muted" />
        </p>
        {thanksFor && (
          <p className="mt-3 max-w-full break-words">
            <BiText v={thanksFor} className="items-center" km="text-[16px] font-semibold leading-relaxed" en="mt-1 text-[13px] text-muted" />
          </p>
        )}
        {alert}
        {uploads.pending > 0 && !uploads.revoked && (
          <div role="status" className="mt-4 rounded-xl bg-hard-soft px-3 py-2 text-[14px]">
            <BiText v={C.wait} className="items-center" en="text-[12px]" />
          </div>
        )}
        <div className="mt-6 flex flex-col gap-2">
          {(item || onEnd) && resting && <BiButton v={goOn} variant={firstButton ? 'secondary' : 'primary'} className="justify-center" {...tap(() => setResting(false))} />}
          {!few && <BiButton v={S.back} icon={<ChevronLeft size={18} />} {...tap(leave)} />}
        </div>
        <div className="mb-auto w-full pb-safe">
          {few && top}
          {resting && restNote}
        </div>
      </main>
    )

  const before = given[item.key]
  const [n, of] = place?.(at, atStart) ?? [0, 0]
  const which = !!item.or && otherWays(item).length > 0
  const back = () => {
    if (step === 'write') setStep('wrong')
    else if (step === 'wrong') setStep('ask')
    else if (at) go(at - 1)
    else onLeave()
  }
  const wrong = () => {
    player.stop()
    setStep('wrong')
  }
  const stop = (
    // Under the phrase, not with the buttons: those leave a long phrase or big text little room as it is.
    <button type="button" {...tap(() => { player.stop(); setResting(true) })} className="mt-auto min-h-11 pt-2 text-[14px] text-muted active:underline">
      <BiText v={C.enough} inline />
    </button>
  )
  return (
    // Low screens: all of it scrolls, so nobody gets to "Right" without having passed the phrase.
    <main ref={screen} className="mx-auto flex h-dvh w-full max-w-md flex-col low:overflow-y-auto">
      <header className="shrink-0 px-4 pt-safe">
        {/* With big text on a small phone "offline" goes under it, and the number stays in one piece. */}
        <div className={cn('flex items-center gap-2 py-2', few && 'flex-wrap')}>
          <RoundIcon v={S.back} {...tap(back)}>
            <ChevronLeft size={24} />
          </RoundIcon>
          {few ? (
            <div role="group" aria-label={biLabel(C.place(n, of))} className="flex-1 whitespace-nowrap text-[17px] font-semibold tabular-nums">
              <span aria-hidden>{of > 1 && `${n} / ${of}`}</span>
            </div>
          ) : (
            <div role="group" aria-label={C.counts(counts.today, counts.all).en} className="min-w-0 flex-1">
              <BiText v={C.counts(counts.today, counts.all)} className="font-semibold tabular-nums" km="text-[14px]" en="text-[12px] font-medium" />
            </div>
          )}
          <UploadBadge queue={queue} quiet={few} />
        </div>
        {step === 'ask' && !few && top}
        {alert}
      </header>

      <div ref={scroller} className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 pt-3 *:shrink-0 low:flex-[1_0_auto] low:overflow-visible">
        {step === 'wrong' ? (
          <NotRight item={item} before={before} heading={heading} step={shown} noneOfThem={which} onAnswer={answer} onWrite={() => setStep('write')} />
        ) : which && step === 'ask' ? (
          <Which item={item} before={before} heading={heading} step={shown} onAnswer={answer} onNone={wrong}>
            {stop}
          </Which>
        ) : (
          <>
            {/* With a question of ours below, only for screen readers. */}
            <h1 ref={heading} tabIndex={-1} className={cn('outline-none', item.ask && 'sr-only')}>
              <BiText v={course === 'en' ? C.promptEnglish : item.title ? C.promptLines : C.promptKhmer} className="text-muted" km="text-[14px]" en="text-[12px]" />
            </h1>
            <Text key={item.key} item={item} course={course} player={player} />
            {/* The phrase comes first: with big text there's room for one of the two, and one "Right" settles the question. */}
            {item.ask && (
              <div className="mt-2 rounded-xl border border-hard/40 bg-hard-soft px-3.5 py-2.5">
                <BiText v={C.question} inline className="text-[12px] font-semibold text-muted" />
                <AskText item={item} km="mt-0.5 text-[15px]" />
              </div>
            )}
            {!!item.others?.length && (
              <div className="mt-2 rounded-xl border border-hard/40 bg-hard-soft px-3.5 py-2.5">
                <BiText v={C.others} inline className="text-[12px] font-semibold text-muted" />
                {item.others.map((o) => (
                  <p key={o} lang="km" className="mt-0.5 whitespace-pre-line break-words text-[20px] leading-relaxed">
                    {o}
                  </p>
                ))}
              </div>
            )}
            {step === 'write' ? <Differently item={item} before={before} draft={drafts.current[item.key]} onDraft={(d) => void (drafts.current[item.key] = d)} onSend={answer} onCancel={() => setStep('wrong')} /> : stop}
          </>
        )}
      </div>

      {step === 'ask' && !which && (
        <footer className="shrink-0 px-4 pt-2 pb-safe">
          <div className="flex flex-col gap-2 pb-2">
            <BiButton
              v={C.right}
              variant="good"
              icon={<CheckIcon size={22} strokeWidth={2.6} />}
              aria-pressed={before?.verdict === 'ok'}
              className={cn('w-full', chosen(before, 'ok'))}
              {...tap(() => answer({ verdict: 'ok' }))}
            />
            <div className="flex flex-wrap gap-2">
              <BiButton
                v={C.change}
                icon={<X size={20} className="shrink-0" />}
                aria-pressed={before?.verdict === 'change'}
                className={cn('flex-[3] px-3!', chosen(before, 'change'))}
                {...tap(wrong)}
              />
              <BiButton v={C.unsure} aria-pressed={before?.verdict === 'unsure'} className={cn('flex-[2] px-3!', chosen(before, 'unsure'))} {...tap(() => answer({ verdict: 'unsure' }))} />
            </div>
          </div>
        </footer>
      )}
    </main>
  )
}

/** On a step back: what they had said. */
const chosen = (before: Given | undefined, verdict: Verdict) => before?.verdict === verdict && 'ring-2 ring-fg ring-offset-2 ring-offset-bg'

/** What a context line begins with. */
const PICTURE = /^[^\p{L}\p{N}“"]+/u

/** The text, the learned language first and bigger. */
function Text({ item, course, player }: { item: CheckItem; course: Course; player: TakePlayer }) {
  const playing = usePlayer(player)
  const [broken, setBroken] = useState(false)
  const talk = !!item.title
  const size = (s: string) => (talk || item.lines.length > 1 ? (s.length > 30 ? 'text-[20px]' : 'text-[24px]') : s.length > 40 ? 'text-[24px]' : s.length > 18 ? 'text-[28px]' : 'text-[36px]')
  const play = (url: string) => {
    if (playing === url) return player.stop()
    setBroken(false)
    void player.play(url).then((ok) => setBroken(!ok))
  }
  // Say Khmer's may be only in English: then it comes after what everybody can read.
  const first = course === 'en' || !!item.ctxKm
  const [picture] = item.ctx?.match(PICTURE) ?? ['']
  const ctx = item.ctxKm ? (
    <BiText v={{ km: picture + item.ctxKm.replace(PICTURE, ''), en: (item.ctx ?? '').replace(PICTURE, '') }} className="mb-3" km="text-[16px] leading-relaxed" en="text-[12.5px] text-muted" />
  ) : (
    item.ctx && (
      <p lang={course === 'en' ? 'km' : 'en'} className={cn('text-[13px] text-muted', first ? 'mb-3' : 'mt-2')}>
        {item.ctx}
      </p>
    )
  )
  return (
    <div className="mt-2 rounded-[var(--radius-card)] bg-surface p-4">
      {first && ctx}
      <WhoSays item={item} className="mb-3" />
      <ul className="space-y-4">
        {item.lines.map((l, i) => {
          const url = l.audio && audioUrl(l.audio)
          const label = talk ? l.who : i > 0 ? `${C.answer.km} · ${C.answer.en}` : undefined
          return (
            <li key={i} className="flex items-start gap-3">
              <div className="min-w-0 flex-1 break-words">
                {label && <div className="text-[12px] font-semibold text-muted">{label}</div>}
                {course === 'en' ? (
                  <>
                    <p lang="en" className={cn('font-semibold leading-snug', size(l.en))}>
                      {l.en}
                    </p>
                    <p lang="km" className={cn('mt-1 leading-relaxed', talk ? 'text-[19px]' : 'text-[24px]')}>
                      {l.km}
                    </p>
                  </>
                ) : (
                  <>
                    <p lang="km" className={cn('font-semibold leading-relaxed', size(l.km))}>
                      {l.km}
                    </p>
                    <p lang="en" className="mt-1 text-[15px] text-muted">
                      {l.en}
                    </p>
                  </>
                )}
              </div>
              {url && (
                <RoundIcon v={C.play} onClick={() => play(url)} className={cn(playing === url && 'bg-accent! text-accent-fg!')}>
                  <Volume2 size={22} />
                </RoundIcon>
              )}
            </li>
          )
        })}
      </ul>
      {!first && ctx}
      <div role="status">{(broken || (playing && item.lines.some((l) => l.audio && audioUrl(l.audio) === playing))) && <BiText v={broken ? C.noSound : C.voice} inline className="mt-3 block text-[12.5px] text-muted" />}</div>
    </div>
  )
}

/** What is typed so far, kept while they look at the phrase again. */
type Draft = { theirs: string; comment: string }

/** "Write it yourself (if you like)": the Khmer to change, and room for a word about it. */
function Differently({ item, before, draft, onDraft, onSend, onCancel }: { item: CheckItem; before?: Given; draft?: Draft; onDraft: (d: Draft) => void; onSend: (g: Given) => void; onCancel: () => void }) {
  const { km } = textOf(item.lines)
  const [theirs, setTheirs] = useState(draft?.theirs ?? before?.theirs ?? km)
  const [comment, setComment] = useState(draft?.comment ?? before?.comment ?? '')
  useEffect(() => onDraft({ theirs, comment }))
  const field = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    field.current?.focus()
    field.current?.scrollIntoView({ block: 'center' })
  }, [])
  const changed = theirs.trim() !== km && theirs.trim() !== ''
  const box = 'mt-1.5 w-full resize-none rounded-2xl bg-surface-2 px-4 py-3'
  return (
    <form
      className="mt-4 flex flex-col gap-3 pb-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSend({ verdict: 'change', ...(changed && { theirs: theirs.trim() }), ...(comment.trim() && { comment: comment.trim() }) })
      }}
    >
      <label>
        <BiText v={C.theirs} className="font-semibold" km="text-[15px]" en="text-[12.5px] font-medium" />
        <textarea ref={field} lang="km" value={theirs} onChange={(e) => setTheirs(e.target.value)} maxLength={CHECK_LIMITS.maxText} rows={Math.max(2, item.lines.length + 1)} className={cn(box, 'text-[20px] leading-relaxed')} />
      </label>
      <label>
        <BiText v={C.comment} className="font-semibold" km="text-[15px]" en="text-[12.5px] font-medium" />
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={CHECK_LIMITS.maxComment} rows={2} className={cn(box, 'text-[16px]')} />
      </label>
      <BiText v={C.reuse} className="text-muted" km="text-[13.5px] leading-relaxed" en="text-[12px]" />
      <div className="flex gap-2">
        <BiButton v={C.cancel} onClick={onCancel} />
        <BiButton v={C.send} type="submit" variant="primary" disabled={!changed && !comment.trim()} className="flex-1" />
      </div>
    </form>
  )
}
