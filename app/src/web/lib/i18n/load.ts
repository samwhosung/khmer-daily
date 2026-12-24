// Interface text: how a download of sounds goes (components/settings/OfflineAudio; its other texts are in offline.ts and settings.ts).
const en = {
  /** The phone is full: how many of the clips it could keep. */
  full: (saved: string, total: string) => `Your device is full: ${saved} of ${total} clips saved. Free up some space, then go on.`,
  /** The button while it runs. */
  stop: 'Stop',
}

const km: typeof en = {
  full: (saved, total) => `ទូរស័ព្ទរបស់អ្នកពេញហើយ៖ បានរក្សាទុកសំឡេង ${saved}/${total}។ សូមលុបអ្វីខ្លះចេញពីទូរស័ព្ទ រួចទាញយកបន្ត។`,
  stop: 'ឈប់',
}

export default { en, km }
