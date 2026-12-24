// This phone's own copy of the backup code (decisions/0018). The server only has a hash, so without a copy
// here nobody could look it up in Settings.
import { useEffect } from 'react'
import type { Me } from '@shared/api'
import { deleteMeta, getMeta, setMeta, type Meta } from './db'
import { session } from './session'
import { createStore, useStore } from './store'

type Copy = Meta['code']

/** undefined: not read yet. */
const copy = createStore<Copy | null | undefined>(undefined)

/** The copy, whoever's account it was for: also after a login that ended by itself, to sign in again with. */
export async function storedCode(): Promise<Copy | null> {
  if (copy.get() === undefined) {
    const stored = (await getMeta('code')) ?? null
    if (copy.get() === undefined) copy.set(stored)
  }
  return copy.get()!
}

export async function keepCode(me: Me, code: string): Promise<void> {
  if (!me.code) return
  const kept = { code, createdAt: me.code.createdAt }
  copy.set(kept)
  await setMeta('code', kept)
}

/**
 * A new one was asked for and no answer came: the server may have made it, and then this one opens
 * nothing. It isn't shown until the server has said which one counts (`settleCode`).
 */
export async function doubtCode(): Promise<void> {
  const kept = await storedCode()
  if (!kept) return
  copy.set({ ...kept, unsure: true })
  await setMeta('code', { ...kept, unsure: true }).catch(() => {}) // a full phone: true for this visit at least
}

/** The account has just come from the server: its createdAt tells whether this one still counts. */
export async function settleCode(): Promise<void> {
  const kept = await storedCode()
  if (!kept?.unsure) return
  const { unsure: _, ...sure } = kept
  copy.set(sure)
  await setMeta('code', sure)
}

export async function dropCode(): Promise<void> {
  copy.set(null)
  await deleteMeta('code')
}

/** Hook: the account's code if this phone knows it, null if it doesn't (made on another phone), undefined while looking. */
export function useBackupCode(): string | null | undefined {
  useEffect(() => void storedCode(), [])
  const kept = useStore(copy)
  const { me } = useStore(session)
  if (kept === undefined) return undefined
  return kept && !kept.unsure && me?.code?.createdAt === kept.createdAt ? kept.code : null
}

/** Hook: whether the code this phone knows may have just been replaced (doubtCode). */
export const useCodeInDoubt = (): boolean => !!useStore(copy)?.unsure
