// Which app this page is (decisions/0007): en.<domain> is English Daily, anything else Khmer
// Daily. No imports from lib/, so every module can read it.
import { courseForHost, type Course } from '@shared/content'

/** This app's course, fixed for the page's lifetime. */
export const APP_COURSE: Course = typeof location === 'undefined' ? 'km' : courseForHost(location.hostname)

export const APP_NAME = APP_COURSE === 'en' ? 'English Daily' : 'Khmer Daily'

// Two things depend on where the app runs. deploy/deploy.sh sets them while it builds, from deploy/server.env;
// without them (development, tests, a plain `npm run build`) both are on. The ?. is for the browser tests, which read this file
// without Vite.

/**
 * Sounds (the pronunciation guides, ear drill and Say it). The computer voice gets some Khmer sounds wrong, so
 * a deployed Khmer Daily hides it until people have recorded the words (KHMER_SOUNDS). English Daily's
 * computer voice is itself a good model, so there it's always on.
 */
export const SOUNDS_ON: boolean = APP_COURSE === 'en' || import.meta.env?.VITE_SOUNDS !== 'off'

/** Whether the other app runs beside this one (COURSES): only then is there a link to it. */
export const OTHER_APP_ON: boolean = import.meta.env?.VITE_OTHER_APP !== 'off'

/** The public repository, for links to it: `repository` in the package.json above app/. Empty: no link anywhere. */
export const REPO: string = import.meta.env?.VITE_REPO ?? ''
