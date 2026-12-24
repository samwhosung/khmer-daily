import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { ChevronRight, Ear, Mic } from 'lucide-react'
import { ownWord, type Deck, type Segment, type SoundGuide, type SoundPair } from '@shared/content'
import { SOUNDS_ON } from '../lib/app'
import { useAudio, stopAudio } from '../lib/audio'
import { cn } from '../lib/cn'
import { useDeck } from '../lib/content'
import { useFace } from '../lib/course'
import { useT } from '../lib/i18n'
import { ALL_SOUNDS, findSound, loadBest, type BestScores, type Voice, wordAudio } from '../lib/sounds'
import { RomanText } from '../components/RomanText'
import { SayIt } from '../components/sounds/SayIt'
import { NoSounds } from '../components/sounds/NoSounds'
import { VoicePlay } from '../components/sounds/VoicePlay'
import { BackScreen } from '../components/ui/BackScreen'
import { IconButton } from '../components/ui/IconButton'
import { Segmented } from '../components/ui/Segmented'
import { useScrollToTop } from '../components/ui/useScrollToTop'

/**
 * Sounds: how to make the sounds people don't catch when he says them.
 * The list of guides; each guide at /sounds/:id; the ear drill at /drill/sounds.
 */
export default function Sounds() {
  return SOUNDS_ON ? <SoundList /> : <Navigate to="/" replace />
}

/** One guide: why it's hard, the steps, a trick, a check, example words and minimal pairs. */
export function SoundGuideRoute() {
  return SOUNDS_ON ? <GuidePage /> : <Navigate to="/" replace />
}

function useBestLine(best: BestScores) {
  const t = useT('enapp').sounds
  return (key: string) => (best[key] ? t.best(best[key].right, best[key].total) : null)
}

function SoundList() {
  useScrollToTop()
  const { deck } = useDeck()
  const [best] = useState(loadBest)
  const bestLine = useBestLine(best)
  const t = useT('enapp').sounds
  const { backToToday } = useT('study')
  const sounds = deck?.sounds
  if (!sounds?.length) return <NoSounds />

  // The rhythm guide (stress) goes last, whatever its place in the deck.
  const ordered = [...sounds.filter((s) => s.id !== 'rhythm'), ...sounds.filter((s) => s.id === 'rhythm')]
  const anyPairs = sounds.some((s) => s.pairs.length)
  const allBest = bestLine(ALL_SOUNDS)
  return (
    <BackScreen title={t.title} back="/" backLabel={backToToday}>
      <p className="mx-auto max-w-md pt-5 text-center text-[15px] leading-relaxed text-muted text-balance">
        {t.intro}
      </p>
      {anyPairs && (
        <Link
          to="/drill/sounds"
          className="mt-5 flex items-center gap-3 rounded-card bg-accent px-5 py-4 text-accent-fg transition-transform active:scale-[0.99]"
        >
          <Ear size={26} aria-hidden className="shrink-0" />
          <span className="min-w-0 flex-1 leading-snug">
            <span className="block text-[17px] font-semibold">{t.drillAll}</span>
            <span className="block text-[13px]">{t.drillAllSub}{allBest ? ` · ${allBest}` : ''}</span>
          </span>
          <ChevronRight size={20} aria-hidden className="shrink-0" />
        </Link>
      )}
      <ol aria-label={t.guides} className="mt-5 flex flex-col gap-2 pb-8">
        {ordered.map((s) => {
          const b = bestLine(s.id)
          return (
            <li key={s.id}>
              <Link
                to={`/sounds/${s.id}`}
                className="flex items-center gap-3 rounded-card border border-line px-4 py-3 transition-colors hover:bg-surface-2 active:bg-surface-2"
              >
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="block text-[15px] font-semibold">{s.title}</span>
                  <span className="block text-[13px] text-muted">{s.short}</span>
                  {(s.pairs.length > 0 || b) && (
                    <span className="mt-0.5 block text-[12px] text-muted tabular-nums">
                      {[s.pairs.length ? t.pairs(s.pairs.length) : null, b].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </span>
                <ChevronRight size={18} aria-hidden className="shrink-0 text-faint" />
              </Link>
            </li>
          )
        })}
      </ol>
    </BackScreen>
  )
}

function GuidePage() {
  const { id } = useParams()
  useScrollToTop(id)
  const { deck } = useDeck()
  useEffect(() => stopAudio, [])
  if (!deck?.sounds?.length) return <NoSounds />
  const sound = findSound(deck, id)
  if (!sound) return <Navigate to="/sounds" replace />
  return <Guide deck={deck} sound={sound} />
}

function Section({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('mt-7', className)}>
      <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wider text-muted">{title}</h2>
      {children}
    </section>
  )
}

const Text = ({ segments }: { segments: Segment[] }) => <RomanText segments={segments} />

function Guide({ deck, sound }: { deck: Deck; sound: SoundGuide }) {
  const t = useT('enapp').sounds
  const { targetLang } = useFace()
  const { back } = useT('common')
  const [voice, setVoice] = useState<Voice>('f')
  const examples = useMemo(() => sound.examples.map((km) => deck.lexicon[km]).filter((w) => !!w), [deck, sound])
  const [sayKm, setSayKm] = useState<string | null>(null)
  useEffect(() => setSayKm(null), [sound.id])
  const sayWord = examples.find((w) => w.km === sayKm)
  const sayModel = ownWord(deck, sayWord)
  return (
    <BackScreen title={sound.title} back="/sounds" backLabel={back}>
      <div className="pb-10 pt-5 text-[16px] leading-relaxed">
        <p className="px-1 text-[15px] text-muted">{sound.short}</p>

        {sound.hard.length > 0 && (
          <Section title={t.whyHard}>
            <p className="px-1">
              <Text segments={sound.hard} />
            </p>
          </Section>
        )}

        {sound.steps.length > 0 && (
          <Section title={t.howTo}>
            <ol className="flex flex-col gap-3">
              {sound.steps.map((step, i) => (
                <li key={i} className="flex gap-3 px-1">
                  <span
                    aria-hidden
                    className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[14px] font-semibold text-accent tabular-nums"
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <Text segments={step} />
                  </span>
                </li>
              ))}
            </ol>
          </Section>
        )}

        {sound.trick.length > 0 && (
          <Section title={t.trick}>
            <div className="rounded-2xl bg-accent-soft px-4 py-3">
              <Text segments={sound.trick} />
            </div>
          </Section>
        )}

        {sound.check.length > 0 && (
          <Section title={t.check}>
            <div className="rounded-2xl bg-surface-2 px-4 py-3">
              <Text segments={sound.check} />
            </div>
          </Section>
        )}

        {/* Ear first (the list says so): hear the difference, then the drill, then say the examples. */}
        {sound.pairs.length > 0 && (
          <Section title={t.difference}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="text-[14px] text-muted">{t.differenceHint}</p>
              <Segmented
                label={t.voice}
                value={voice}
                onChange={setVoice}
                options={[
                  { value: 'f', label: t.woman },
                  { value: 'm', label: t.man },
                ]}
              />
            </div>
            <ul className="flex flex-col gap-2">
              {sound.pairs.map((p) => (
                <PairCard key={p.id} pair={p} voice={voice} />
              ))}
            </ul>
            <Link
              to={`/drill/sounds/${sound.id}`}
              className="mt-5 flex h-14 items-center justify-center gap-2 rounded-full bg-accent px-6 text-[17px] font-semibold text-accent-fg transition-transform active:scale-[0.99]"
            >
              <Ear size={22} aria-hidden /> {t.drillThis}
            </Link>
          </Section>
        )}

        {examples.length > 0 && (
          <Section title={t.examples}>
            <ul className="flex flex-col gap-2">
              {examples.map((w) => {
                const model = ownWord(deck, w)
                const on = sayWord?.km === w.km
                return (
                  <li key={w.km} className={cn('rounded-card border px-4 py-3', on ? 'border-accent' : 'border-line')}>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
                        <span lang={targetLang} className="text-[20px] font-bold text-accent">{w.r}</span>
                        <span className="text-[15px] text-muted khmer:text-[17px] khmer:text-fg">{w.g}</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {w.audio && <VoicePlay src={w.audio} voice="f" word={w.r} />}
                        {w.audioM && <VoicePlay src={w.audioM} voice="m" word={w.r} />}
                        {model && (
                          <IconButton label={t.sayYourself(w.r)} onClick={() => setSayKm(on ? null : w.km)} className={cn(on && 'bg-accent-soft text-accent')}>
                            <Mic size={20} aria-hidden />
                          </IconButton>
                        )}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
            {/* One Say it for the word picked, so the page stays short and the hints show once. */}
            {sayWord && sayModel && (
              <div className="mt-3">
                <p className="mb-2 px-1 text-[15px]">
                  {t.say} <span lang={targetLang} className="font-bold text-accent">{sayWord.r}</span>
                </p>
                <SayIt model={sayModel} km={sayWord.km} />
              </div>
            )}
          </Section>
        )}
      </div>
    </BackScreen>
  )
}

function PairHalf({ word, voice, side }: { word: SoundPair['a']; voice: Voice; side: 'a' | 'b' }) {
  const t = useT('enapp').sounds
  const { targetLang } = useFace()
  const { playing, play } = useAudio(wordAudio(word, voice))
  return (
    <button
      type="button"
      onClick={() => void play()}
      aria-label={t.hear(word.r, word.g)}
      className={cn(
        'flex min-h-16 flex-1 flex-col items-center justify-center px-3 py-2.5 text-center transition-colors',
        side === 'a' ? 'rounded-l-card' : 'rounded-r-card',
        playing ? 'bg-accent-soft' : 'hover:bg-surface-2 active:bg-surface-2',
      )}
    >
      <span lang={targetLang} className="text-[19px] font-bold leading-tight text-accent">{word.r}</span>
      <span className="text-[14px] leading-snug text-muted khmer:text-[16px] khmer:text-fg">{word.g}</span>
    </button>
  )
}

function PairCard({ pair, voice }: { pair: SoundPair; voice: Voice }) {
  return (
    <li data-pair={pair.id} className="rounded-card border border-line">
      <div className="flex items-stretch">
        <PairHalf word={pair.a} voice={voice} side="a" />
        <span aria-hidden className="my-3 w-px bg-line" />
        <PairHalf word={pair.b} voice={voice} side="b" />
      </div>
      {pair.note && <p className="border-t border-line px-4 py-2 text-[13px] leading-snug text-muted">{pair.note}</p>}
    </li>
  )
}
