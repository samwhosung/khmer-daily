import { useCallback, useEffect, useMemo, useState } from 'react'
import { Flag, Lightbulb } from 'lucide-react'
import type { Deck } from '@shared/content'
import { PlayGate } from '../../components/play/PlayGate'
import { Round, useTwoAnswers } from '../../components/play/Round'
import { RoundEnd } from '../../components/play/RoundEnd'
import { useRoundSound } from '../../components/play/useRoundSound'
import { useEndActions, useProgress, useRounds } from '../../components/play/useRounds'
import { PhraseTop } from '../../components/PhraseTop'
import { RomanText } from '../../components/RomanText'
import { FlagSheet } from '../../components/study/FlagSheet'
import { FrontButton } from '../../components/study/FrontButton'
import { SideHeading, stop } from '../../components/study/SideHeading'
import { SoundTrouble } from '../../components/study/SoundTrouble'
import { IconButton } from '../../components/ui/IconButton'
import { useLeave } from '../../components/ui/useLeave'
import { WordChips } from '../../components/WordChips'
import { playAudio, stopAudio } from '../../lib/audio'
import { useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import type { PlayData } from '../../lib/play/data'
import { dealMix, slotWords, wordAudio, type MixItem } from '../../lib/play/mix'
import { useSettings } from '../../lib/settings'

/** Mix it up: new sentences from frames and words he knows. */
export default function Mix() {
  return <PlayGate game="mix">{(d) => <Play {...d} />}</PlayGate>
}

function Play({ deck, met }: PlayData) {
  const { items, n, again } = useRounds('mix', (used, rng) => dealMix(deck, met, used, rng))
  return <Sentences key={n} deck={deck} items={items} onAgain={again} />
}

/** Everything a round can play, the sentences first. */
const roundAudio = (deck: Deck, items: MixItem[]): string[] => [
  ...items.map((x) => x.sentence.audio),
  ...items.flatMap((x) => (x.nth ? [] : (x.pattern.tip ?? []).flatMap((s) => (!('t' in s) && s.audio) || []))),
  ...items.flatMap((x) => x.sentence.words.flatMap((w) => wordAudio(deck, w.km) ?? [])),
]

function Sentences({ deck, items, onAgain }: { deck: Deck; items: MixItem[]; onAgain: () => void }) {
  const t = useT('play')
  const labels = useT('cards').show
  const [{ autoplay }] = useSettings()
  const { at, item, right, missed, answer } = useProgress('mix', items, (x) => x.sentence.id)
  const [shown, setShown] = useState(false)
  const { flagSentence } = useT('rest')
  const [flagging, setFlagging] = useState(false)
  const closeFlag = useCallback(() => setFlagging(false), [])
  useRoundSound(useMemo(() => roundAudio(deck, items), [deck, items]))
  const leave = useLeave('/')
  const end = useEndActions(onAgain)
  // Before the answer: silence, whatever the last one was still saying.
  useEffect(() => stopAudio(), [at])

  const twoAnswers = useTwoAnswers((had) => {
    setShown(false)
    answer(had)
  })
  if (!item) return <RoundEnd title={t.round.score(right, items.length)} missed={missed.map((x) => x.sentence)} actions={end} />

  const show = () => {
    setShown(true)
    if (autoplay) void playAudio(item.sentence.audio)
  }
  return (
    <>
      <Round
        name={t.strip.mix}
        step={at}
        done={at}
        of={items.length}
        onClose={leave}
        big={{ label: labels.say, run: show }}
        answers={shown ? twoAnswers : null}
        task="say"
        answered={shown}
        covered={flagging}
        // Nobody has checked most of these, so they need it more than the phrases do. With the answer: before, it would give it away.
        corner={
          shown && (
            <IconButton label={flagSentence} onClick={() => setFlagging(true)} className="animate-fade">
              <Flag size={19} />
            </IconButton>
          )
        }
      >
        {shown ? <Answer item={item} deck={deck} /> : <Front item={item} />}
      </Round>
      <FlagSheet noteId={flagging ? item.sentence.id : null} onClose={closeFlag} />
    </>
  )
}

/**
 * What the sentence means, and the frame it's made with, so that the task is the word and the order.
 * From a frame's second sentence on he builds that himself; the frame is a hint.
 */
function Front({ item: { sentence, pattern, nth } }: { item: MixItem }) {
  const { face, targetLang } = useFace()
  const t = useT('play').mix
  const { tasks } = useT('cards')
  const [hint, setHint] = useState(false)
  return (
    <div data-item={sentence.id} className="flex flex-col items-center text-center">
      <SideHeading>
        {stop(tasks.say.back)} {face(sentence).meaning}
      </SideHeading>
      <div className="text-[28px] font-semibold leading-snug tracking-tight text-balance before:content-['“'] after:content-['”']">{face(sentence).meaning}</div>
      <div className="mt-5 flex min-h-11 items-center justify-center px-2">
        {nth === 0 || hint ? (
          <p lang={targetLang} className="text-[17px] text-muted animate-fade">{pattern.r.replace('_', '___')}</p>
        ) : (
          <FrontButton onClick={() => setHint(true)} icon={<Lightbulb size={15} />}>
            {t.hint}
          </FrontButton>
        )}
      </div>
    </div>
  )
}

/** How it goes, with what he put in the frame standing out. The frame's tip comes with its first sentence. */
function Answer({ item: { sentence, pattern, nth }, deck }: { item: MixItem; deck: Deck }) {
  const { face, targetLang } = useFace()
  const [{ showKhmerScript }] = useSettings()
  const { meaning, script } = face(sentence)
  return (
    <div data-item={sentence.id} className="flex w-full flex-col items-center gap-4 text-center animate-rise">
      <SideHeading>
        <span lang={targetLang}>{stop(sentence.r)}</span> {meaning}
      </SideHeading>
      <PhraseTop r={sentence.r} accent={slotWords(sentence)} meaning={meaning} script={showKhmerScript && script} audio={sentence.audio} />
      <SoundTrouble files={[sentence.audio]} className="-my-2" />
      {/* A tap plays the word: its sheet would lead out of the round. */}
      <WordChips
        words={sentence.words}
        onWord={(km) => {
          const audio = wordAudio(deck, km)
          if (audio) void playAudio(audio)
        }}
      />
      {nth === 0 && pattern.tip && (
        <div className="w-full rounded-2xl bg-surface-2 px-4 py-3 text-left text-[15px] leading-relaxed">
          <RomanText segments={pattern.tip} />
        </div>
      )}
    </div>
  )
}
