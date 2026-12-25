import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { Flag } from 'lucide-react'
import type { Deck, DrillPrice } from '@shared/content'
import { playAudio, stopAudio } from '../../lib/audio'
import { cn } from '../../lib/cn'
import { useFace } from '../../lib/course'
import { dealNumbers, type DrillSet, type SayNumber } from '../../lib/drill'
import { useT } from '../../lib/i18n'
import { useSettings } from '../../lib/settings'
import { PHRASE_SIZE, PhraseTop } from '../PhraseTop'
import { Roman } from '../RomanText'
import { FlagSheet } from '../study/FlagSheet'
import { SideHeading, stop } from '../study/SideHeading'
import { SoundTrouble } from '../study/SoundTrouble'
import { IconButton } from '../ui/IconButton'
import { useLeave } from '../ui/useLeave'
import { NumberSwitches } from './NumberSwitches'
import { Round, useTwoAnswers } from './Round'
import { RoundEnd } from './RoundEnd'
import { useRoundSound } from './useRoundSound'
import { useEndActions, useProgress, useRounds } from './useRounds'

interface Props {
  deck: Deck
  /** The numbers a round is dealt from (drillPool). */
  pool: DrillPrice[]
  kind: DrillSet
  kinds: DrillSet[]
}

/** The number drill the other way round (/drill/prices/say): he sees an amount, as on a tag or a banknote, and says it. */
export function SayNumbers({ deck, pool, kind, kinds }: Props) {
  const { items, n, again } = useRounds('prices', (used, rng) => dealNumbers(deck, pool, used, rng))
  return <Amounts key={n} items={items} kind={kind} kinds={kinds} onAgain={again} />
}

function Amounts({ items, kind, kinds, onAgain }: { items: SayNumber[]; onAgain: () => void } & Pick<Props, 'kind' | 'kinds'>) {
  const t = useT('play')
  const { numbers } = useT('enapp')
  const labels = useT('cards').show
  const [{ autoplay }] = useSettings()
  const { at, item, right, missed, answer } = useProgress('prices', items, (x) => x.id)
  const [shown, setShown] = useState(false)
  const [flagging, setFlagging] = useState(false)
  const closeFlag = useCallback(() => setFlagging(false), [])
  useRoundSound(useMemo(() => items.flatMap(({ price }) => [price.audio, price.audioSlow]), [items]))
  const leave = useLeave('/')
  const end = useEndActions(onAgain)
  // Before the answer: silence, whatever the last one was still saying.
  useEffect(() => stopAudio(), [at])

  const twoAnswers = useTwoAnswers((had) => {
    setShown(false)
    answer(had)
  })
  if (!item)
    return (
      <RoundEnd
        title={t.round.score(right, items.length)}
        // A phone number has no Khmer of its own: its digits.
        missed={missed.map(({ price: p }) => ({ km: p.kind === 'phone' ? p.display : p.km, r: p.r, en: p.display, audio: p.audio }))}
        actions={end}
      >
        <NumberSwitches say kind={kind} kinds={kinds} className="mt-6 short:mt-3" />
      </RoundEnd>
    )

  const show = () => {
    setShown(true)
    if (autoplay) void playAudio(item.price.audio)
  }
  return (
    <>
      <Round
        name={numbers.sayName[kind]}
        step={at}
        done={at}
        of={items.length}
        onClose={leave}
        big={{ label: labels.say, run: show }}
        answers={shown ? twoAnswers : null}
        task="say"
        words={numbers.sayHead?.[kind]}
        answered={shown}
        covered={flagging}
        // With the answer: before, the sheet would give it away.
        corner={
          shown && (
            <IconButton label={numbers.flag[kind]} onClick={() => setFlagging(true)} className="animate-fade">
              <Flag size={19} />
            </IconButton>
          )
        }
      >
        {shown ? <Answer item={item} /> : <Front price={item.price} words={numbers.sayHead?.[kind].back} />}
        {/* Under the amount: on a phone turned sideways only one of them is in sight. */}
        {at === 0 && !shown && <NumberSwitches say kind={kind} kinds={kinds} className="mt-10 short:mt-6" />}
      </Round>
      <FlagSheet noteId={flagging ? item.id : null} onClose={closeFlag} />
    </>
  )
}

/** The amount as it stands on a tag or a banknote, and nothing else. */
function Front({ price, words }: { price: DrillPrice; words?: string }) {
  const { tasks } = useT('cards')
  return (
    <div data-price={price.id} className="text-center">
      <SideHeading>
        {stop(words ?? tasks.say.back)} {price.display}
      </SideHeading>
      {/* A phone number is long: with big phone text its last digits would be out of sight. */}
      <div className={cn('font-bold leading-tight tracking-tight text-balance tabular-nums', price.kind === 'phone' ? 'text-[34px]' : 'text-[44px]')}>{price.display}</div>
    </div>
  )
}

function Answer({ item: { price, also } }: { item: SayNumber }) {
  const { course, targetLang } = useFace()
  const t = useT('enapp').numbers
  return (
    <div data-price={price.id} className="flex w-full flex-col items-center gap-4 text-center animate-rise">
      <SideHeading>
        <span lang={targetLang}>{stop(price.r)}</span> {price.display}
      </SideHeading>
      <PhraseTop
        r={price.r}
        phrase={
          // In the groups he says it in, as many as fit on a line.
          price.kind === 'phone' && (
            <div lang={targetLang} className="flex flex-wrap justify-center gap-x-3">
              {price.r.split(', ').map((group, i, all) => (
                <Fragment key={i}>
                  {i > 0 && ' '}
                  <Roman r={i < all.length - 1 ? `${group},` : group} size={PHRASE_SIZE.small} />
                </Fragment>
              ))}
            </div>
          )
        }
        meaning={price.display}
        script={course === 'km' && price.km}
        audio={price.audio}
        slow={price.audioSlow}
      />
      <SoundTrouble files={[price.audio, price.audioSlow]} className="-my-2" />
      {also.length > 0 && <p className="text-[15px] leading-snug text-muted text-balance">{t.alsoWorks(also)}</p>}
    </div>
  )
}
