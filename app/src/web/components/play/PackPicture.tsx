import type { Pack } from '@shared/content'
import { useArt } from '../../lib/art'
import { cn } from '../../lib/cn'
import { Art } from '../Art'

/** The drawing that stands for a set; its emoji, at the same size, while there's none. `className` sets the size. */
export function PackPicture({ pack, className }: { pack: Pack; className: string }) {
  const { svg } = useArt(pack.cover)
  if (svg) return <Art noteId={pack.cover} className={className} />
  return (
    <span aria-hidden className={cn('flex shrink-0 items-center justify-center text-[48px] leading-none', className)}>
      {pack.emoji}
    </span>
  )
}
