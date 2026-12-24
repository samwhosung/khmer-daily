import type { Deck, DrillPrice, Lexeme, Note } from '@shared/content'

const lexicon: Record<string, Lexeme> = {}
/** Chips from "a moment=បន្តិច": what he learns, and what it means. */
const chips = (words: string[]) =>
  words.map((w) => {
    const [r, g] = w.split('=')
    const km = r.toLowerCase()
    lexicon[km] = { km, r: km, g, audio: `w-${km}.mp3`, audioM: `w-${km}-m.mp3` }
    return { km, r, g }
  })
const note = (id: string, pos: number, en: string, km: string, words: string[], more: Partial<Note> = {}): Note => ({
  id, pos, theme: 'basics', band: 1, dir: 'LS', km, r: en, en, ctx: '👋 ជាមួយភ្ញៀវ', spk: 'f', words: chips(words),
  audio: `${id}.mp3`, audioSlow: `${id}-slow.mp3`, sayAudio: `${id}-m.mp3`, sayAudioSlow: `${id}-m-slow.mp3`, ...more,
}) // prettier-ignore
const number = (id: string, kind: DrillPrice['kind'], display: string, r: string, wrong: string[], value = 1): DrillPrice => ({
  id, value, kind, display, wrong, km: '', r, spk: 'f', ctx: '💵 តម្លៃ', audio: `${id}.mp3`, audioSlow: `${id}-slow.mp3`,
}) // prettier-ignore

/** A tiny English Daily deck in the shapes deck/build_en.py writes: English keys, Khmer meanings, times and phone numbers. */
export const deckEn: Deck = {
  version: 'en-test-1',
  generatedAt: '2026-12-01T00:00:00Z',
  course: 'en',
  sayDelay: 2,
  themes: [{ id: 'basics', label: 'មូលដ្ឋាន', emoji: '👋' }],
  notes: [
    note('en-hello', 0, 'Hello', 'សួស្តី', ['Hello=សួស្តី'], { find: 'hi, ជំរាបសួរ' }),
    note('en-wait', 1, 'Please wait a moment', 'សូមចាំបន្តិច', ['Please=សូម', 'wait=ចាំ', 'a moment=បន្តិច'], { find: 'hold on, រង់ចាំ' }),
    note('en-check', 2, 'Can I get the check?', 'គិតលុយ', ['Can I get=សុំ', 'the check=គិតលុយ'], { find: 'bill, receipt, វិក្កយបត្រ' }),
    note('en-love', 3, 'I love you', 'បងស្រឡាញ់អូន', ['I=ខ្ញុំ', 'love=ស្រឡាញ់', 'you=អ្នក']),
    note('en-late', 4, "It's late, go to sleep", 'យប់ហើយ ទៅគេងទៅ', ["It's=វា", 'late=យឺត', 'go to sleep=ទៅគេង']),
    note('en-honey', 5, 'Good night, honey', 'រាត្រីសួស្តី អូនសម្លាញ់', ['Good night=រាត្រីសួស្តី', 'honey=អូនសម្លាញ់']),
    note('en-family', 6, 'My family likes you', 'គ្រួសារខ្ញុំចូលចិត្តអ្នក', ['My=របស់ខ្ញុំ', 'family=គ្រួសារ', 'likes=ចូលចិត្ត', 'you=អ្នក']),
  ],
  lexicon,
  drill: {
    prices: [
      number('en-pr-15', 'usd', '$15', 'fifteen dollars', ['$50', '$16', '$14'], 60_000),
      number('en-pr-5000', 'riel', '5,000 riel', 'five thousand riel', ['50,000 riel', '4,000 riel', '6,000 riel'], 5000),
      number('en-pr-t730', 'time', '7:30', 'seven thirty', ['6:30', '8:30', '7:13'], 450),
      number('en-pr-tel', 'phone', '019 345 678', 'zero one nine, three four five, six seven eight', ['019 345 687', '019 435 678', '019 395 678'], 19345678),
    ],
  },
}
