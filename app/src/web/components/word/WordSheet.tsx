import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigationType, useSearchParams } from 'react-router'
import { noteAudio, ownWord, phrasebookSide, type Note } from '@shared/content'
import { SOUNDS_ON } from '../../lib/app'
import { notesWithWord, useDeck } from '../../lib/content'
import { useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { useKnowledge, type Knowledge } from '../../lib/knowledge'
import { soundsOfWord } from '../../lib/sounds'
import { Art } from '../Art'
import { SayIt } from '../sounds/SayIt'
import { SoundChips } from '../sounds/SoundChips'
import { PlayButton } from '../ui/PlayButton'
import { Sheet } from '../ui/Sheet'

/** How many of a common word's phrases show at first. */
const FIRST = 8

/** The word whose whole list he opened last: still open when he comes back from one of its phrases. */
let allOf: string | null = null

/** The phrase he opened last from each word's sheet: in view again when Back returns to it. */
const openedFrom = new Map<string, string>()

/** A word's phrases, the useful ones on top: those he has met, then the short ones. */
export function wordPhrases(notes: Note[], knowledge: ReadonlyMap<string, Knowledge> | null): Note[] {
  const unmet = (n: Note) => ((knowledge?.get(n.id) ?? 'new') === 'new' ? 1 : 0)
  return [...notes].sort((a, b) => unmet(a) - unmet(b) || a.r.length - b.r.length || a.pos - b.pos)
}

/** One word (`km` is its lexicon key): how it reads, meaning, audio, and the phrases that use it. */
export function WordSheet({ km, onClose }: { km: string | null; onClose: () => void }) {
  const { deck } = useDeck()
  const knowledge = useKnowledge()
  const phrases = useMemo(() => (deck && km ? wordPhrases(notesWithWord(deck, km), knowledge) : []), [deck, km, knowledge])
  const [all, setAll] = useState(allOf)
  const { face, course, targetLang } = useFace()
  const t = useT('phrases')

  const [params] = useSearchParams()
  const returned = useNavigationType() === 'POP' && km !== null && params.get('word') === km
  const last = (returned && openedFrom.get(km)) || null
  const lastRow = useRef<HTMLLIElement>(null)
  useLayoutEffect(() => {
    if (last) lastRow.current?.scrollIntoView({ block: 'center' })
  }, [last])

  if (!deck || !km) return null

  // Words missing from the lexicon still have a chip in the phrases using them.
  const word = deck.lexicon[km] ?? phrases[0]?.words.find((w) => w.km === km)
  // Say it yourself against your own kind of voice, and the sounds in it that are hard to get right.
  const lex = deck.lexicon[km]
  const model = SOUNDS_ON ? ownWord(deck, lex) : undefined
  const sounds = SOUNDS_ON ? soundsOfWord(deck, km) : []

  // Spelled the same, said differently: only those he can meet in a phrase.
  const alike = (lex?.alike ?? []).flatMap((w) => (deck.lexicon[w] && notesWithWord(deck, w).length ? deck.lexicon[w] : []))

  // One more than the first few isn't worth a button.
  const shown = all === km || phrases.length <= FIRST + 1 ? phrases : phrases.slice(0, FIRST)

  return (
    <Sheet
      open
      onClose={onClose}
      label={t.word.label(word?.r ?? km)}
      title={<span className="text-[13px] font-medium uppercase tracking-wider text-muted">{t.word.title}</span>}
    >
      <div className="flex flex-col items-center gap-1 pb-5 pt-1 text-center">
        <div lang={targetLang} className="text-[32px] font-bold leading-tight tracking-tight text-accent">{word?.r ?? km}</div>
        {word?.g && <div className="text-[17px] khmer:text-[19px]">{word.g}</div>}
        {course === 'km' && (
          <div lang="km" className="text-[22px] text-muted">
            {km}
          </div>
        )}
        {deck.lexicon[km]?.audio && <PlayButton src={deck.lexicon[km].audio} label={t.list.play(word?.r ?? km)} className="mt-2" />}
        {model && (
          <div className="mt-3 w-full">
            <SayIt model={model} km={km} compact />
          </div>
        )}
        {sounds.length > 0 && <SoundChips sounds={sounds} className="mt-3" />}
        {alike.map((w) => (
          <div key={w.km} className="mt-3 flex items-center gap-2 text-[15px] leading-snug text-muted">
            <p className="min-w-0">{t.word.alike(w.r, w.g)}</p>
            {w.audio && <PlayButton src={w.audio} variant="soft" label={t.word.playAlike(w.r, w.g)} />}
          </div>
        ))}
      </div>

      {phrases.length > 0 && (
        <section className="border-t border-line pt-4">
          <h3 className="mb-1 text-[13px] font-medium text-muted">
            {t.word.inPhrases(phrases.length)}
          </h3>
          <ul className="-mx-2">
            {shown.map((n) => (
              <li key={n.id} ref={n.id === last ? lastRow : undefined} className="flex items-center gap-2 pr-2">
                {/* No onClose: the address changes, and Back returns to this sheet. */}
                <Link
                  to={`/phrases/${n.id}`}
                  onClick={() => openedFrom.set(km, n.id)}
                  className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-surface-2"
                >
                  <Art noteId={n.id} className="size-10" />
                  <div className="min-w-0 flex-1">
                    <div lang={targetLang} className="text-[15px] font-semibold text-accent">{n.r}</div>
                    <div className="text-[14px] khmer:text-[16px]">{face(n).meaning}</div>
                  </div>
                </Link>
                <PlayButton src={noteAudio(n, phrasebookSide(n)).audio} variant="soft" label={t.list.play(n.r)} />
              </li>
            ))}
          </ul>
          {shown.length < phrases.length && (
            <button
              type="button"
              className="mt-2 flex min-h-11 w-full items-center justify-center rounded-full text-[15px] font-semibold text-accent hover:bg-surface-2"
              onClick={() => setAll((allOf = km))}
            >
              {t.word.showAll(phrases.length)}
            </button>
          )}
        </section>
      )}
    </Sheet>
  )
}
