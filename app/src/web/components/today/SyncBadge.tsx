import { Cloud, CloudAlert, CloudCheck, CloudOff, RefreshCw, type LucideIcon } from 'lucide-react'
import { syncNow, useSyncStatus } from '../../lib/sync'
import { cn } from '../../lib/cn'
import { useT } from '../../lib/i18n'
import { ago } from '../ui/format'

/** Quiet sync state. Mostly an icon; words only when something needs attention. Tap to sync now. */
export function SyncBadge() {
  const { status, lastSyncedAt, unsynced } = useSyncStatus()
  const t = useT('today').sync
  if (status === 'local') return null // no sync on this device: nothing to report

  const pending = unsynced > 0 ? ` · ${t.toSync(unsynced)}` : ''
  const view = {
    idle: unsynced > 0 ? { icon: Cloud, text: '', label: t.waiting(unsynced) } : { icon: CloudCheck, text: '', label: t.synced },
    syncing: { icon: RefreshCw, text: '', label: t.syncing },
    offline: { icon: CloudOff, text: t.offline, more: pending, label: `${t.offline}${pending}` },
    error: { icon: CloudAlert, text: t.notSynced, label: t.failed },
  }[status] as { icon: LucideIcon; text: string; more?: string; label: string }
  const title = lastSyncedAt ? t.last(view.label, ago(lastSyncedAt)) : view.label

  return (
    <button
      type="button"
      onClick={() => void syncNow().catch(() => {})}
      aria-label={title}
      title={title}
      className={cn(
        'inline-flex h-11 min-w-11 max-w-full items-center justify-center gap-1.5 rounded-full px-2 text-[13px] font-medium transition-colors hover:bg-surface-2',
        status === 'error' ? 'text-hard' : 'text-muted',
      )}
    >
      <view.icon size={18} strokeWidth={2} className={cn('shrink-0', status === 'syncing' && 'animate-spin')} aria-hidden />
      {view.text && (
        // One line: how many wait is left out where there's no room for it (large text on a small phone).
        <span className="flex h-lh min-w-0 flex-wrap overflow-hidden whitespace-pre">
          <span>{view.text}</span>
          <span>{view.more}</span>
        </span>
      )}
    </button>
  )
}
