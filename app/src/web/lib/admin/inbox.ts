// The inbox on /admin, sorted for one person with little time: messages to read, phrases to fix
// (one row each, however many people flagged it), and phrases people wished for (a tally). Pure.
import { APP_FEEDBACK_ID, WANTED, type AdminFlag } from '@shared/api'

export interface PhraseFlags {
  noteId: string
  /** Newest first. */
  flags: AdminFlag[]
}

export interface Wish {
  text: string
  flags: AdminFlag[]
}

/** This many messages from one phone are a flood: one row, or they'd push everyone else's off the screen. */
export const FLOOD = 5

export interface Inbox {
  /** Usually one flag each. */
  messages: AdminFlag[][]
  phrases: PhraseFlags[]
  wished: Wish[]
}

export const isAppFeedback = (noteId: string) => noteId === APP_FEEDBACK_ID.km || noteId === APP_FEEDBACK_ID.en

/** `flags` newest first, as the server lists them. The most flagged phrase and the most wished word come first. */
export function sortInbox(flags: readonly AdminFlag[]): Inbox {
  const messages = new Map<string, AdminFlag[]>()
  const phrases = new Map<string, PhraseFlags>()
  const wished = new Map<string, Wish>()
  for (const f of flags) {
    if (!isAppFeedback(f.noteId)) {
      const p = phrases.get(f.noteId)
      if (p) p.flags.push(f)
      else phrases.set(f.noteId, { noteId: f.noteId, flags: [f] })
    } else if (f.text?.startsWith(WANTED)) {
      const text = f.text.slice(WANTED.length).trim()
      const key = `${f.noteId} ${text.toLowerCase().replace(/[\s.,!?]+/g, ' ').trim()}`
      const w = wished.get(key)
      if (w) w.flags.push(f)
      else wished.set(key, { text, flags: [f] })
    } else {
      const key = f.fromDevice >= FLOOD ? `phone ${f.device} ${f.noteId}` : f.id
      const m = messages.get(key)
      if (m) m.push(f)
      else messages.set(key, [f])
    }
  }
  const most = <T extends { flags: AdminFlag[] }>(m: Map<string, T>) => [...m.values()].sort((a, b) => b.flags.length - a.flags.length)
  return { messages: [...messages.values()], phrases: most(phrases), wished: most(wished) }
}

export const hasKhmer = (text: string | null | undefined): text is string => !!text && /[\u1780-\u17ff]/.test(text)

/** Google Translate with the text filled in, opened only on a tap. Cut short: a longer address is refused. By characters: half an emoji can't be put in an address. */
export const translateUrl = (text: string) => `https://translate.google.com/?sl=km&tl=en&op=translate&text=${encodeURIComponent([...text].slice(0, 1200).join(''))}`

export interface ContactPart {
  text: string
  href?: string
}

/** Where a link someone left may lead. Anything else stays plain text: strangers write these. */
const SAFE_HOSTS = /^(?:www\.|m\.)?(?:t\.me|telegram\.me|wa\.me|facebook\.com|fb\.com|m\.me|instagram\.com|line\.me)$/i

/** A phone number as the world dials it. Without a country code it's Cambodian ("012 000 222"). */
function international(number: string): string | null {
  const digits = number.replace(/\D/g, '')
  if (number.trim().startsWith('+')) return digits.length >= 8 && digits.length <= 15 ? digits : null
  if (digits.startsWith('00')) return digits.slice(2)
  if (digits.startsWith('855')) return digits
  return /^0\d{8,9}$/.test(digits) ? `855${digits.slice(1)}` : null
}

/** What someone left to be reached at, in pieces: an email, a Telegram name or a number can be tapped. */
export function contactParts(contact: string): ContactPart[] {
  const whatsApp = /whats\s*app|\bwa\b/i.test(contact)
  const telegram = /tele(?:gram)?|\btg\b|តេឡេក្រាម/i.test(contact)
  const FIND = /[^\s@,;:()]+@[^\s@,;()]+\.[a-z]{2,}|(?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}\/[^\s,;]*|@[A-Za-z]\w{3,31}|\+?\d[\d\s().-]{6,}\d/gi
  const out: ContactPart[] = []
  let at = 0
  const plain = (text: string) => text && out.push({ text })
  for (const m of contact.matchAll(FIND)) {
    const href = linkFor(m[0], { whatsApp, telegram })
    if (!href) continue
    plain(contact.slice(at, m.index))
    out.push({ text: m[0], href })
    at = m.index + m[0].length
  }
  plain(contact.slice(at))
  // "Telegram sokha_99", without the @.
  const name = /^\s*(?:telegram|tele|tg)\s*[:：]?\s*([A-Za-z]\w{4,31})\s*$/i.exec(contact)
  if (!out.some((p) => p.href) && name) return [{ text: contact, href: `https://t.me/${name[1]}` }]
  return out
}

function linkFor(found: string, { whatsApp, telegram }: { whatsApp: boolean; telegram: boolean }): string | null {
  if (found.startsWith('@')) return `https://t.me/${found.slice(1)}`
  if (found.includes('/')) {
    try {
      const url = new URL(/^https?:/i.test(found) ? found : `https://${found}`)
      return SAFE_HOSTS.test(url.hostname) ? `https://${url.hostname}${url.pathname}${url.search}` : null
    } catch {
      return null
    }
  }
  if (found.includes('@')) return `mailto:${found}`
  const number = international(found)
  return number && (whatsApp ? `https://wa.me/${number}` : telegram ? `https://t.me/+${number}` : `tel:+${number}`)
}
