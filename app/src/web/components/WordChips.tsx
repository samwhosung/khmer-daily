import type { WordChip } from '@shared/content'
import { cn } from '../lib/cn'
import { useFace } from '../lib/course'

/**
 * The word-by-word breakdown of a phrase. Tap a chip to open the word. One word alone is no breakdown,
 * unless `single` asks for it. `start`: from the left, under a line of a conversation.
 */
export function WordChips({ words, onWord, single, start }: { words: WordChip[]; onWord?: (km: string) => void; single?: boolean; start?: boolean }) {
  const { targetLang } = useFace()
  if (words.length < (single ? 1 : 2)) return null
  return (
    <div className={cn('flex flex-wrap gap-1.5', !start && 'justify-center')}>
      {words.map((w, i) => (
        <button
          key={i}
          type="button"
          disabled={!onWord}
          onClick={(e) => {
            e.stopPropagation()
            onWord?.(w.km)
          }}
          // Khmer letters have feet (ខ្ញុំ), on some phones longer ones than here.
          className={cn('flex min-w-12 max-w-full flex-col items-center rounded-xl bg-surface-2 px-2.5 pt-1.5 leading-tight transition-colors enabled:hover:bg-line', targetLang ? 'pb-2' : 'pb-1.5')}
        >
          <span lang={targetLang} className={cn('font-semibold text-accent', targetLang ? 'text-[17px]' : 'text-[15px]')}>{w.r}</span>
          {/* Khmer letters are finer than Latin ones: at 12 px nobody reads them. */}
          <span className={cn(targetLang ? 'text-[15px]' : 'text-[12px] text-muted')}>{w.g}</span>
        </button>
      ))}
    </div>
  )
}
