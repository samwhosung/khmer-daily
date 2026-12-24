// Which key presses are the screen's (Space for the big button, 1 and 2 for the two answers) and which
// belong to the control that has focus. Used by the study screen and the practice games.

export const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
const isControl = (t: EventTarget | null) => t instanceof HTMLElement && /^(BUTTON|A)$/.test(t.tagName)

/**
 * The button or link last tapped or clicked. It keeps focus afterwards, but unlike one
 * reached with Tab it must not swallow Space/Enter: after tapping ▶ or "slow", Space still
 * reveals the answer instead of replaying the audio.
 */
let tapped: Element | null = null
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => (tapped = e.target instanceof Element ? e.target.closest('button, a') : null), true)
  window.addEventListener('keydown', (e) => e.key === 'Tab' && (tapped = null), true)
}
/** A button or link reached with the keyboard: Space and Enter are its own. */
export const isKeyboardControl = (t: EventTarget | null) => isControl(t) && t !== tapped
