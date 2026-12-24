import { useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { noteAudio, phrasebookSide, type CardKind, type Note } from '@shared/content'
import { useFace } from '../../lib/course'
import { useT } from '../../lib/i18n'
import { Art } from '../Art'
import { IconButton } from '../ui/IconButton'
import { PlayButton, SequencePlayButton, SlowButton } from '../ui/PlayButton'
import { useModal } from '../ui/useModal'
import { CopyButton } from './CopyButton'

/** Only the longest phrases on a small phone with very big text get this small (a pixel is half as large again there): better small than half missing. */
const MIN_PX = 14
const MAX_PX = 112

/** The text as large as its box allows: the biggest size at which it still fits, all lines and the longest word. */
function BigText({ children, lang }: { children: string; lang?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    const el = box.current
    const p = text.current
    if (!el || !p) return
    const fit = () => {
      let lo = MIN_PX
      let hi = MAX_PX
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2)
        p.style.fontSize = `${mid}px`
        if (p.scrollHeight <= el.clientHeight && p.scrollWidth <= el.clientWidth) lo = mid
        else hi = mid - 1
      }
      p.style.fontSize = `${lo}px`
    }
    fit()
    // Turning the phone, and the Khmer font arriving after the first paint.
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    let on = true
    void document.fonts?.ready.then(() => on && fit())
    return () => {
      on = false
      ro.disconnect()
    }
  }, [children])
  return (
    <div ref={box} className="flex min-h-0 w-full flex-1 items-center-safe justify-center overflow-y-auto low:portrait:min-h-32">
      <p ref={text} lang={lang} className="w-full text-balance font-semibold !leading-[1.45]">
        {children}
      </p>
    </div>
  )
}

/** The phone doesn't go dark in someone else's hand. The browser lets go of the lock whenever the page is hidden: ask again after. */
function useScreenOn() {
  useEffect(() => {
    let open = true
    let lock: WakeLockSentinel | undefined
    const ask = async () => {
      if (document.visibilityState !== 'visible') return
      const got = await navigator.wakeLock?.request('screen').catch(() => undefined) // battery saver, or not allowed
      if (open) lock = got
      else void got?.release()
    }
    void ask()
    document.addEventListener('visibilitychange', ask)
    return () => {
      open = false
      document.removeEventListener('visibilitychange', ask)
      void lock?.release()
    }
  }, [])
}

/**
 * Full-screen, to hand the phone to someone: the drawing, then the phrase in their script as large as
 * fits. Under it, small, what the learner needs: the romanization, the meaning, the sound. Always black
 * on white, whatever the theme: it gets read in the sun. `clips`: played one after another while the
 * note has no sound of its own.
 */
export function ShowThem({ note, side = phrasebookSide(note), clips, onClose }: { note: Note; side?: CardKind; clips?: string[]; onClose: () => void }) {
  const voice = noteAudio(note, side)
  const { face, targetLang } = useFace()
  const { meaning, script } = face(note)
  const dialog = useRef<HTMLDivElement>(null)
  const c = useT('common')
  const t = useT('phrases').page

  useModal(dialog, true, onClose)
  useScreenOn()

  return createPortal(
    <div
      ref={dialog}
      tabIndex={-1}
      role="dialog"
      aria-modal
      aria-label={t.showThem}
      className="always-light fixed inset-0 z-50 flex flex-col bg-white pt-safe pb-safe text-black outline-none animate-fade"
    >
      <IconButton label={c.close} tone="soft" onClick={onClose} className="absolute right-3 top-3 z-10">
        <X size={22} />
      </IconButton>
      <div className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col items-center gap-4 px-5 pb-6 pt-6 text-center short:gap-2 short:pb-4 short:pt-4 low:landscape:px-16 low:portrait:overflow-y-auto low:portrait:pt-14">
        {/* On a phone turned sideways, or with very big text, their script needs the room more: at least three lines of it, and the buttons scroll. */}
        <Art noteId={note.id} className="size-40 short:size-28 low:hidden" />
        <BigText lang={script ? 'km' : targetLang}>{script ?? note.r}</BigText>
        <div className="flex flex-col items-center gap-0.5">
          {script && <p className="text-[18px] font-bold leading-tight text-accent">{note.r}</p>}
          <p className="text-[15px] text-muted">{meaning}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {voice.audio ? <PlayButton src={voice.audio} size="lg" /> : clips && <SequencePlayButton files={clips} size="lg" />}
          {voice.slow && <SlowButton src={voice.slow} />}
          <CopyButton text={script ?? note.r} />
        </div>
      </div>
    </div>,
    document.body,
  )
}
