import { Star } from 'lucide-react'
import type { Note } from '@shared/content'
import { useT } from '../../lib/i18n'
import { setSaved, useSaved } from '../../lib/saved'
import { IconButton } from '../ui/IconButton'

/** The star on a phrase's page: filled when it's in Saved. */
export function SaveButton({ note }: { note: Note }) {
  const saved = useSaved().includes(note.id)
  const t = useT('phrases').page
  return (
    <IconButton label={saved ? t.unsave : t.save} onClick={() => void setSaved(note, !saved)}>
      <Star size={21} className={saved ? 'fill-current text-accent' : undefined} />
    </IconButton>
  )
}
