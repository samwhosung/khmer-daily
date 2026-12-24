// The backup code (decisions/0018): 16 digits, the one way back into an account that needs no phone in particular.

export const CODE_LENGTH = 16

/** "7123 4567 8901 2345" (also for a half-typed one). */
export const showCode = (digits: string): string => digits.replace(/(\d{4})(?=\d)/g, '$1 ')

/** Latin digits for the Khmer ones (០ to ៩): a Khmer keyboard types those. */
const latinDigits = (text: string) => text.replace(/[\u17e0-\u17e9]/g, (d) => String(d.charCodeAt(0) - 0x17e0))

/**
 * The code in whatever was typed or pasted: spaces, dashes and Khmer digits are fine, and so is the whole
 * message he once sent himself. null when there aren't exactly 16 digits in a row.
 */
export function readCode(text: string): string | null {
  const runs = latinDigits(text)
    .replace(/(\d)[^\S\n]*[-–—.\u200b]?[^\S\n]*(?=\d)/g, '$1')
    .match(/\d+/g)
  return runs?.find((r) => r.length === CODE_LENGTH) ?? null
}

/** Shows what's being typed in fours; anything that isn't a code yet (a pasted message) stays as it is. */
export function tidyCode(text: string): string {
  const whole = readCode(text)
  if (whole) return showCode(whole)
  const latin = latinDigits(text)
  return /^[\d\s-]*$/.test(latin) ? showCode(latin.replace(/\D/g, '')) : text
}
