import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { isDialogue, phrasebookSide, noteAudio } from '@shared/content'
import { useAnyTrouble } from '../../lib/audio'
import { deckStore, getNote } from '../../lib/content'
import { useT } from '../../lib/i18n'
import { useStore } from '../../lib/store'
import { noticeShown, settingNotSaved, soundNotice, unsavedShown } from '../../lib/trouble'
import { IconButton } from '../ui/IconButton'

const SOUND_MS = 5000
/** With a second sentence. */
const LONGER_MS = 9000

/** Where a phrase that won't play can be shown instead: its page, a row of the phrasebook or of a set. Not a conversation, nor what is on show already. */
function wayOut(file: string): 'showOnPage' | 'showInList' | null {
  const { deck } = deckStore.get()
  const at = location.pathname.match(/^\/(?:phrases(?:\/([^/]+))?|packs\/[^/]+)\/?$/)
  if (!deck || !at || new URLSearchParams(location.search).has('big')) return null
  const note = at[1] ? getNote(deck, decodeURIComponent(at[1])) : deck.notes.find((n) => noteAudio(n, phrasebookSide(n)).audio === file)
  return note && !isDialogue(note) ? (at[1] ? 'showOnPage' : 'showInList') : null
}

/**
 * Two things that would otherwise go wrong without a word, as a short line at the top:
 * - a setting that couldn't be saved (a full phone); it stays until he closes it or it's saved. Not where
 *   the line about his answers stands (trust/Unsaved): that matters more, and this one would lie on it.
 * - a sound that won't load, where nothing on the screen says so (study/SoundTrouble does on a
 *   card's front and on a phrase's page). Once, then not again until a sound has played: offline, every button would say it.
 *   It goes with the screen it was said on: "show them this screen" means that one.
 * Outside #root, which the first run puts out of reach: there it would cover Skip and couldn't be closed.
 */
export function Notices({ path }: { path: string }) {
  const t = useT('trust')
  const c = useT('common')
  const settingLost = useStore(settingNotSaved)
  const unsaved = !useStore(unsavedShown) && settingLost
  const { file, playing } = useAnyTrouble()
  const told = useRef(false)
  const sound = useStore(soundNotice)
  const [ms, setMs] = useState(SOUND_MS)

  useEffect(() => {
    if (playing) {
      told.current = false
      soundNotice.set(null)
    }
  }, [playing])

  useEffect(() => soundNotice.set(null), [path])

  useEffect(() => {
    if (!file || told.current || document.querySelector('[data-sound-trouble]')) return
    told.current = true
    const way = wayOut(file)
    soundNotice.set([navigator.onLine ? t.noSound : t.noSoundOffline, way && t[way]].filter(Boolean).join(' '))
    setMs(way ? LONGER_MS : SOUND_MS)
  }, [file, t])

  useEffect(() => {
    if (!sound) return
    const timer = setTimeout(() => soundNotice.set(null), ms)
    return () => clearTimeout(timer)
  }, [sound, ms])

  const text = unsaved ? t.settingNotSaved : sound
  useEffect(() => noticeShown.set(!!text), [text])
  if (!text) return null
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-4 pt-[calc(env(safe-area-inset-top)+12px)]">
      <div
        role={unsaved ? 'alert' : 'status'}
        className="pointer-events-auto flex w-full max-w-sm items-center gap-2 rounded-2xl border border-line bg-surface py-1.5 pl-4 pr-1.5 shadow-sheet animate-rise"
      >
        <span className="flex-1 py-1 text-[14px] font-medium leading-snug">{text}</span>
        <IconButton label={c.close} onClick={() => (unsaved ? settingNotSaved.set(false) : soundNotice.set(null))}>
          <X size={18} />
        </IconButton>
      </div>
    </div>,
    document.body,
  )
}
