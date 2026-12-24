// Which of the account's passkeys this phone has: Settings doesn't offer "Add this device" for one that's in the list.
// Only a mark on the phone, for the screen. It goes with everything else about him (ownData.ts forgetPhone).
const KEY = 'kd-passkey'

export function passkeyHere(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null // storage blocked: the button stays, and says so if there's nothing to add
  }
}

/** Made or used here. One used on another phone (a laptop shows a code to scan) isn't on this one. */
export function rememberPasskey({ id, authenticatorAttachment }: { id: string; authenticatorAttachment?: string | null }) {
  if (authenticatorAttachment === 'cross-platform') return
  try {
    localStorage.setItem(KEY, id)
  } catch {
    // As above.
  }
}
