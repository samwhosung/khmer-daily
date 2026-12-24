// Loaded into the server that the browser tests run against: wherever it reads a sound, it gets one short tone.
// So the tests need no network and none of the tens of thousands of real ones, and they sound the same everywhere.
import fs from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { fileURLToPath } from 'node:url'

const TONE = fileURLToPath(new URL('../fixtures/sound.mp3', import.meta.url))
const { readFile } = fs
fs.readFile = (file, ...more) => readFile(/[\\/]audio[\\/](kd|rec)-[0-9a-f]{12}\.mp3$/.test(String(file)) ? TONE : file, ...more)
syncBuiltinESMExports()
