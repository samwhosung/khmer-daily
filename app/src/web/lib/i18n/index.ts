// Interface text in the learner's own language: English in Khmer Daily, Khmer in English Daily
// (lib/course.ts langOf). Each area keeps both languages side by side, so a
// missing or mismatched Khmer string is a type error. See GLOSSARY.md for the Khmer terms.
import { APP_COURSE } from '../app'
import { langOf, type Lang } from '../course'
import accounts from './accounts'
import cards from './cards'
import common from './common'
import counts from './counts'
import days from './days'
import emergency from './emergency'
import enapp from './enapp'
import facebook from './facebook'
import help from './help'
import insight from './insight'
import intro from './intro'
import load from './load'
import mend from './mend'
import minutes from './minutes'
import offline from './offline'
import open from './open'
import pages from './pages'
import people from './people'
import phrases from './phrases'
import play from './play'
import rest from './rest'
import settings from './settings'
import stats from './stats'
import study from './study'
import stumbles from './stumbles'
import today from './today'
import trust from './trust'

const areas = { accounts, cards, common, counts, days, emergency, enapp, facebook, help, insight, intro, load, mend, minutes, offline, open, pages, people, phrases, play, rest, settings, stats, study, stumbles, today, trust }
type Areas = typeof areas
export type Area = keyof Areas
export type Strings<A extends Area> = Areas[A]['en']

/** The interface language: this app's learners' own (English Daily speaks Khmer). */
export const currentLang = (): Lang => langOf(APP_COURSE)

/** One area's strings in the interface language (a hook by name, for symmetry; it never changes in a page's life). */
export function useT<A extends Area>(area: A): Strings<A> {
  return areas[area][currentLang()]
}

/** The same outside React (errors thrown from lib code, toasts). */
export const tr = <A extends Area>(area: A): Strings<A> => areas[area][currentLang()]
