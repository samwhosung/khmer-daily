// Which app this is (decisions/0007): the address decides the course. en.<domain> is English
// Daily (English for Khmer speakers, Khmer interface); anything else is Khmer Daily.
import { useLayoutEffect } from 'react'
import { courseOf, face, originFor, type Course, type Deck } from '@shared/content'
import { APP_COURSE, APP_NAME } from './app'
import { useDeck } from './content'

export type Lang = 'en' | 'km'

export { APP_COURSE, APP_NAME }

/** The interface language for a course: the learner's own language. */
export const langOf = (course: Course): Lang => (course === 'en' ? 'km' : 'en')

/** Hook form, for components that branch on the course. */
export const useCourse = (): Course => APP_COURSE

/** The other app (Khmer Daily ↔ English Daily): a link on the first screen and at the bottom of Settings. Nobody is sent there by himself (decisions/0007). */
export const otherAppUrl = (origin = location.origin): string => `${originFor(APP_COURSE === 'en' ? 'km' : 'en', origin)}/`

/**
 * How notes read in the deck on screen: `face(x)` gives the phrase being learned (`target`),
 * its meaning in the learner's language, and for Khmer the script. `targetLang` goes on
 * elements showing the target where it differs from the interface (English in the Khmer UI).
 */
export function useFace(deck?: Deck | null) {
  const loaded = useDeck().deck
  const course = courseOf(deck ?? loaded ?? { course: APP_COURSE })
  return {
    course,
    face: (x: { km: string; r: string; en: string }) => face(course, x),
    targetLang: course === 'en' ? ('en' as const) : undefined,
  }
}

/** Keeps <html lang> and the title on this app's (the server sets them too; this covers dev). */
export function useDocumentLang(): void {
  // Before the screens' own effects: a tab then names itself (AppShell).
  useLayoutEffect(() => {
    document.documentElement.lang = langOf(APP_COURSE)
    document.title = APP_NAME
  }, [])
}
