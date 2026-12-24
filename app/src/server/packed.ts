import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { brotliCompress, brotliDecompress, constants } from 'node:zlib'

// The phrases and drawings are megabytes, and every newcomer downloads them. Packed once per version
// here, a visitor costs next to nothing; left to Caddy, they'd be packed again for every phone, on a
// server with one small CPU and little memory.

const brotli = promisify(brotliCompress)
const unbrotli = promisify(brotliDecompress)

export interface Content {
  etag: string
  /** As it is on the disk. Gone once `br` is there: 35 MB for all the files, and hardly anyone asks for it (`plain`). */
  body?: Uint8Array<ArrayBuffer>
  /**
   * The same, packed with brotli, up to a few seconds later than `body`; undefined if that didn't work.
   * Whoever asks meanwhile waits for it: given the plain one, Caddy would pack it again for each of them,
   * just when a restart has everybody asking at once.
   */
  br: Promise<Uint8Array<ArrayBuffer> | undefined>
  /** Being unpacked right now (`plain`). */
  unpacking?: Promise<Uint8Array<ArrayBuffer>>
}
export interface FileVersion {
  mtimeMs: number
  size: number
}

/** One file at a time: packing takes memory while it runs. */
let packing: Promise<unknown> = Promise.resolve()

export async function pack(body: Uint8Array, file: string) {
  try {
    const params = {
      // 7 is nearly as small as the slowest (11) in a fraction of the time and memory.
      [constants.BROTLI_PARAM_QUALITY]: 7,
      // Looks back 1 MB instead of 4: 4% bigger, for 30 MB less memory at the start.
      [constants.BROTLI_PARAM_LGWIN]: 20,
      [constants.BROTLI_PARAM_SIZE_HINT]: body.byteLength,
    }
    return new Uint8Array(await brotli(body, { params }))
  } catch (err) {
    console.error(`${file} couldn't be packed; phones get it through Caddy's compression`, err)
  }
}

/**
 * One file of content/, kept in memory and read again only when it has changed. However many ask at the
 * same moment (right after a restart, everybody does), it's read once: they all wait for the same promise.
 */
export function contentFile(file: string): (version: FileVersion) => Promise<Content> {
  let now: (FileVersion & { content: Promise<Content> }) | null = null
  return (v) => {
    if (now?.mtimeMs === v.mtimeMs && now.size === v.size) return now.content
    const mine = { ...v, content: read() }
    now = mine
    mine.content.catch(() => {
      if (now === mine) now = null // the next request tries again
    })
    return mine.content

    async function read(): Promise<Content> {
      const body = await readFile(file)
      // By its turn a newer version may be there already.
      const br = packing.then(() => (now === mine ? pack(body, file) : undefined))
      packing = br
      const content: Content = { body, etag: `"${createHash('sha1').update(body).digest('hex').slice(0, 20)}"`, br }
      void br.then((small) => {
        if (small) content.body = undefined
      })
      return content
    }
  }
}

/**
 * The unpacked file, from the packed one: by now the disk may have a newer version than the ETag says.
 * Whoever asks at the same moment shares it: 6 MB for each of them would be too much for a small server.
 */
export async function plain(content: Content): Promise<Uint8Array<ArrayBuffer>> {
  if (content.body) return content.body
  content.unpacking ??= content.br
    .then(async (small) => new Uint8Array(await unbrotli(small!)))
    .finally(() => (content.unpacking = undefined))
  return content.unpacking
}

/** Whether the phone takes brotli (every browser does over HTTPS). "br;q=0" says no. */
export const takesBrotli = (acceptEncoding: string | undefined) =>
  (acceptEncoding ?? '').split(',').some((e) => /^\s*br\s*(;\s*q=(?!0(\.0*)?\s*$).*)?$/i.test(e))
