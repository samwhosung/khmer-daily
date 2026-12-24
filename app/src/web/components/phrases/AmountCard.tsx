import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ownVoice, type Deck, type Note } from '@shared/content'
import { amountClips, amountWordClips, type SpokenAmount } from '../../lib/amounts'
import { joinClips } from '../../lib/joinClips'
import { useT } from '../../lib/i18n'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { PlayButton, SequencePlayButton } from '../ui/PlayButton'
import { useSheetParam } from '../word/useSheetParam'
import { ShowThem } from './ShowThem'

/** The amount said in one go: a clip the deck has, else its words' clips joined on the phone (null until they are, or if one is missing). */
function useAmountSound(deck: Deck, said: SpokenAmount): { audio: string; slow: string } | null {
  const ready = useMemo(() => amountClips(deck, said), [deck, said])
  const [joined, setJoined] = useState<{ said: SpokenAmount; audio: string; slow: string } | null>(null)
  useEffect(() => {
    if (ready) return
    let made: { audio: string; slow: string } | null = null
    let gone = false
    const drop = () => {
      if (made) [made.audio, made.slow].forEach((url) => URL.revokeObjectURL(url))
    }
    joinClips(amountWordClips(deck, said)).then(
      (clips) => {
        made = clips
        if (gone) drop()
        else setJoined({ said, ...clips })
      },
      () => {}, // offline without the audio: the play button below tries the words one by one
    )
    return () => {
      gone = true
      drop()
    }
  }, [ready, deck, said])
  return ready ?? (joined?.said === said ? joined : null)
}

/** "15000" in the search box: how to say it, to hear or to show. `phrase`: the deck's own one for it, which a tap opens. */
export function AmountCard({ deck, said, phrase }: { deck: Deck; said: SpokenAmount; phrase?: Note }) {
  const t = useT('phrases')
  const sound = useAmountSound(deck, said)
  // In the address, so Back closes the big screen and stays in the search. The amount itself, so that one left
  // there by a reload doesn't open it for the next number he types.
  const [showing, show, close] = useSheetParam('amount')
  const label = t.list.play(said.r)
  const slow = sound?.slow ?? ''
  const audio = sound?.audio ?? ''
  // "Show someone" takes a phrase.
  const note: Note = { id: 'amount', pos: 0, theme: 'numbers', band: 1, dir: 'S', km: said.km, r: said.r, en: said.display, ctx: '', spk: ownVoice(deck), words: [], audio, audioSlow: slow, sayAudio: audio, sayAudioSlow: slow } // prettier-ignore
  const text = (
    <>
      <div className="text-[15px] text-muted">{said.about ? t.search.about(said.display) : said.display}</div>
      <div className="text-[22px] font-bold leading-tight tracking-tight text-accent">{said.r}</div>
      <div lang="km" className="mt-1 text-[26px] font-semibold leading-snug">
        {said.km}
      </div>
    </>
  )
  return (
    <Card className="mt-1 p-4">
      <div className="flex items-center gap-3">
        {phrase ? (
          <Link to={`/phrases/${phrase.id}`} className="-m-2 min-w-0 flex-1 rounded-xl p-2 transition-colors hover:bg-surface-2">
            {text}
          </Link>
        ) : (
          <div className="min-w-0 flex-1">{text}</div>
        )}
        {sound ? <PlayButton src={sound.audio} size="lg" label={label} /> : <SequencePlayButton files={amountWordClips(deck, said)} size="lg" label={label} />}
      </div>
      <Button variant="secondary" block className="mt-3" onClick={() => show(said.display)}>
        {t.search.showThem}
      </Button>
      {showing === said.display && <ShowThem note={note} side="say" clips={amountWordClips(deck, said)} onClose={close} />}
    </Card>
  )
}
