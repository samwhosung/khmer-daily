import { useEffect, useMemo } from 'react'
import { Navigate } from 'react-router'
import { Ambulance, Flame, Phone, ShieldAlert } from 'lucide-react'
import { noteAudio, phrasebookSide, type Note } from '@shared/content'
import { Art } from '../components/Art'
import { DeckError } from '../components/DeckError'
import { ShowThem } from '../components/phrases/ShowThem'
import { BackScreen } from '../components/ui/BackScreen'
import { PlayButton } from '../components/ui/PlayButton'
import { useSheetParam } from '../components/word/useSheetParam'
import { APP_COURSE } from '../lib/app'
import { prefetch, stopAudio } from '../lib/audio'
import { useDeck } from '../lib/content'
import { useFace } from '../lib/course'
import { emergencyAudio, emergencySections, FOREIGNERS_LINES, NUMBERS } from '../lib/emergency'
import { useT } from '../lib/i18n'

const ICONS = { ambulance: Ambulance, police: ShieldAlert, fire: Flame }

/** Read in a hurry: the English first and bold. A tap shows it to whoever is there, full screen. */
function Row({ note, onShow }: { note: Note; onShow: (id: string) => void }) {
  const { face } = useFace()
  const { meaning } = face(note)
  const t = useT('phrases').list
  return (
    <li className="flex items-center gap-2 border-b border-line last:border-0">
      <button
        type="button"
        onClick={() => onShow(note.id)}
        className="-ml-2 flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-surface-2"
      >
        <Art noteId={note.id} className="size-11 max-[259px]:size-9" />
        <span className="min-w-0 flex-1">
          <span className="block text-[18px] font-semibold leading-snug">{meaning}</span>
          <span data-roman className="mt-0.5 block text-[15px] leading-snug text-accent">
            {note.r}
          </span>
        </span>
      </button>
      <PlayButton src={noteAudio(note, phrasebookSide(note)).audio} variant="soft" label={t.play(note.r)} />
    </li>
  )
}

/** Numbers to call, then what to say or show. Khmer Daily only. The numbers don't wait for the deck. */
export default function Emergency() {
  const { deck } = useDeck()
  const c = useT('common')
  const t = useT('emergency')
  const { aiWrote } = useT('open')
  const sections = useMemo(() => (deck ? emergencySections(deck) : []), [deck])
  const [bigId, showBig, closeBig] = useSheetParam('big')
  const big = bigId ? sections.flatMap((s) => s.notes).find((n) => n.id === bigId) : undefined
  useEffect(() => void (deck && prefetch(emergencyAudio(deck))), [deck])
  useEffect(() => stopAudio, [])
  if (APP_COURSE !== 'km') return <Navigate to="/" replace />
  return (
    <BackScreen title={t.title} back="/phrases" backLabel={c.back}>
      <div className="flex flex-wrap gap-2.5 pt-4">
        {NUMBERS.map(({ key, number }) => {
          const Icon = ICONS[key]
          return (
            <a
              key={key}
              href={`tel:${number}`}
              aria-label={t.call(t[key], number)}
              className="flex min-h-28 grow basis-[30%] flex-col items-center justify-center gap-1 rounded-card bg-again-soft px-1 py-3 text-center text-fg transition-transform active:scale-[.98]"
            >
              <Icon size={24} className="text-again" aria-hidden />
              <span className="text-[30px] font-bold leading-none tabular-nums">{number}</span>
              <span className="text-[14px] font-medium">{t[key]}</span>
            </a>
          )
        })}
      </div>
      <div className="mt-2.5 rounded-card border border-line bg-surface px-4 pb-1 pt-3">
        <p className="text-[15px] font-medium leading-snug">{t.foreigners}</p>
        <div className="flex flex-wrap gap-x-4">
          {FOREIGNERS_LINES.map(({ number, dial }) => (
            <a key={dial} href={`tel:${dial}`} aria-label={t.call(t.foreigners, number)} className="flex min-h-12 items-center gap-2 text-[16px] font-semibold tabular-nums">
              <Phone size={18} className="shrink-0 text-again" aria-hidden />
              {number}
            </a>
          ))}
        </div>
      </div>
      <p className="mt-3 px-1 text-[14px] leading-snug text-muted">{t.warning}</p>

      <DeckError />
      {sections.length > 0 && <p className="mt-6 px-1 text-[15px] font-medium">{t.phrases}</p>}
      {sections.map((s) => (
        <section key={s.label} aria-label={s.label} className="pt-5">
          <h2 className="px-1 pb-1 text-[13px] font-semibold text-muted">{s.label}</h2>
          <ul>
            {s.notes.map((n) => (
              <Row key={n.id} note={n} onShow={showBig} />
            ))}
          </ul>
        </section>
      ))}
      <div className="flex flex-col gap-2 px-1 pb-10 pt-8 text-[13px] leading-snug text-muted">
        <p>{t.checked}</p>
        <p>{aiWrote}</p>
      </div>
      {big && <ShowThem note={big} onClose={closeBig} />}
    </BackScreen>
  )
}
