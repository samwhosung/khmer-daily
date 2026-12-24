import { useT } from '../../lib/i18n'
import { useSettings } from '../../lib/settings'
import { PrivacyLink } from '../trust/Links'
import { Group, SwitchRow } from './Group'

/** The off switch for everything anonymous: daily stats (lib/report.ts), firsts (marks.ts) and problems (problems.ts). */
export function PrivacySettings() {
  const [s, update] = useSettings()
  const t = useT('settings').privacy
  const { statsNote } = useT('rest')
  const note = (
    <>
      {/* One sentence: the whole list, t.note and t.also, is behind the link. */}
      <span className="block">{statsNote}</span>
      <PrivacyLink />
    </>
  )
  return (
    <Group title={t.title} note={note}>
      <SwitchRow label={t.share} checked={s.shareStats} onChange={(v) => update({ shareStats: v })} />
    </Group>
  )
}
