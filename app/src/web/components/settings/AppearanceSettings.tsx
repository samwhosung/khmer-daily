import { Monitor, Moon, Sun } from 'lucide-react'
import type { Settings } from '@shared/api'
import { useT } from '../../lib/i18n'
import { useSettings } from '../../lib/settings'
import { Segmented } from '../ui/Segmented'
import { Group } from './Group'

export function AppearanceSettings() {
  const [s, update] = useSettings()
  const t = useT('settings').appearance
  return (
    <Group title={t.title}>
      <div className="px-4 py-3">
        <Segmented<Settings['theme']>
          label={t.theme}
          value={s.theme}
          onChange={(theme) => update({ theme })}
          className="flex w-full"
          options={[
            { value: 'system', label: <><Monitor size={16} aria-hidden /> {t.auto}</> },
            { value: 'light', label: <><Sun size={16} aria-hidden /> {t.light}</> },
            { value: 'dark', label: <><Moon size={16} aria-hidden /> {t.dark}</> },
          ]}
        />
      </div>
    </Group>
  )
}
