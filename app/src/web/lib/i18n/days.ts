// Interface text: his topics from the first day on (decisions/0017): the set for his life on Today, starting what
// he lined up, and the mark on it in a list. English is the Khmer course's interface; km is the English course's
// (Khmer UI). See GLOSSARY.md.
const en = {
  /** Beside "Up next: 10 phrases". */
  startNow: 'Start now',
  /** On a row of a list: lined up, one of his next new phrases. */
  next: 'next',
  /** Under the name of the set on Today. */
  phrases: (n: number): string => `${n} ${n === 1 ? 'phrase' : 'phrases'}`,
  /** The row in the phrasebook that leads to the sets, and the names of a few under it. */
  sets: 'Phrases by situation',
  andMore: (names: string[]): string => `${names.join(', ')} and more`,
}

const km: typeof en = {
  startNow: 'រៀនឥឡូវ',
  next: 'បន្ទាប់',
  phrases: (n) => `${n} ឃ្លា`,
  sets: 'ឃ្លាតាមកន្លែង និងស្ថានភាព',
  andMore: (names) => `${names.join(' · ')} និងច្រើនទៀត`,
}

export default { en, km }
