// Passing the app or a phrase on: the phone's own share sheet, or the link on the clipboard where there is none
// (computers, and the browsers inside other apps on Android).

/** Puts text on the clipboard, in old browsers and in web views without the permission too. False when nothing worked. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const had = document.activeElement
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '') // no keyboard
    area.style.cssText = 'position:fixed;opacity:0'
    document.body.appendChild(area)
    area.select()
    area.setSelectionRange(0, text.length) // iPhones don't always follow select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      // Refused: the caller says so.
    }
    area.remove()
    if (had instanceof HTMLElement) had.focus({ preventScroll: true }) // a screen reader stays on the button
    return ok
  }
}

/** Opens the share sheet, or copies the link (`copy`: something else, like a message with the link in it). 'closed': he looked at the sheet and closed it. */
export async function share({ title, text, url, copy = url }: { title: string; text: string; url: string; copy?: string }): Promise<'shared' | 'closed' | 'copied' | 'failed'> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url })
      return 'shared'
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return 'closed'
      // There but refused (some web views): the clipboard then.
    }
  }
  return (await copyText(copy)) ? 'copied' : 'failed'
}
