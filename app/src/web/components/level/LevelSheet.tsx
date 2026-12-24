import { useT } from '../../lib/i18n'
import { Sheet } from '../ui/Sheet'
import { LevelPicker } from './LevelPicker'

/** Change the starting level: from Settings, and from the line on Today in the first days. */
export function LevelSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT('settings').study
  return (
    <Sheet open={open} onClose={onClose} title={t.level}>
      <p className="mb-4 text-[14px] text-muted">{t.levelBody}</p>
      <LevelPicker />
    </Sheet>
  )
}
