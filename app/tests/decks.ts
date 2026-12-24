import { existsSync } from 'node:fs'

/** Many tests read the built decks. Without them they'd have nothing to test, and that must not look like a success. */
export default function decksAreBuilt() {
  const missing = ['deck.json', 'deck-woman.json', 'deck-en.json', 'art.json'].filter((f) => !existsSync(new URL(`../content/${f}`, import.meta.url)))
  if (missing.length) throw new Error(`app/content/ has no ${missing.join(', ')}. Build the phrases first: npm run deck`)
}
