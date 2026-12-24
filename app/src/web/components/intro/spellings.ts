/**
 * How to read the spelling, for the guide (course content, like its level titles: the English course has none).
 * The one truth is the table in deck/khmer/STYLE.md and the guides in deck/khmer/sounds.yaml: `sound` is the guide that teaches the
 * same letters at length, and what's in “ ” here has to come up there too (tests/web/spellings.test.ts).
 * The web pages and the printed book say the same (SPELLING in deck/publish/phrasebook.py); the test compares that, too.
 * `km` keys the lexicon, so tapping a row plays the word itself. [Brackets] mark the letters that make the sound.
 */
export const SPELLINGS: { r: string; like: string; ex: string; km: string; sound?: string }[] = [
  { r: 'aa', like: 'a long “ah”, as in “f[a]ther” (na has it, too)', ex: 'paa', km: 'ប៉ា', sound: 'short-a-long-aa' },
  { r: 'ae', like: '“eye” cut off halfway', ex: 'tae', km: 'តែ', sound: 'ae-vowel' },
  { r: 'e', like: 'between “eh” and “ay”', ex: 'te', km: 'ទេ' },
  { r: 'eu', like: '“oo” with flat lips', ex: 'teuk', km: 'ទឹក', sound: 'eu-vowel' },
  { r: 'ov', like: '“uh” into “oo”, no v', ex: 'tov, nov', km: 'ទៅ', sound: 'ao-ov' },
  { r: 'j', like: 'a soft ch, no puff of air', ex: 'jong', km: 'ចង់', sound: 'puff-or-no-puff' },
  { r: 'ny', like: 'as in “ca[ny]on”', ex: 'nyam', km: 'ញ៉ាំ', sound: 'ny-nh' },
  { r: "'", like: 'a tiny catch, as in “uh-oh”', ex: "s'aat", km: 'ស្អាត', sound: 'catch' },
]
