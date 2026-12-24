// @vitest-environment node
import { mkdirSync, mkdtempSync, renameSync, truncateSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { FILES } from '../../src/server/files'
import { setup } from './helpers'

const KM = 'khmer.example.com'
const BOOK = 'the book, from the first page to the last'

function start(origin = `https://${KM}`, pages = true) {
  const contentDir = mkdtempSync(path.join(tmpdir(), 'kd-content-'))
  const webDir = mkdtempSync(path.join(tmpdir(), 'kd-web-'))
  writeFileSync(path.join(webDir, 'index.html'), '<!doctype html><title>the app</title>')
  mkdirSync(path.join(contentDir, 'files'))
  for (const name of [...FILES, 'made.json']) if (name !== 'drawings.zip') writeFileSync(path.join(contentDir, 'files', name), name.endsWith('.pdf') ? BOOK : name)
  if (pages) {
    mkdirSync(path.join(contentDir, 'pages/khmer'), { recursive: true })
    writeFileSync(path.join(contentDir, 'pages/khmer/404.html'), 'the list')
  }
  const { app } = setup({ contentDir, webDir, origin })
  const get = (name: string, headers: Record<string, string> = {}, host = KM, method = 'GET') => app.request(`/files/${name}`, { method, headers: { host, accept: 'text/html', ...headers } })
  return { app, get, contentDir }
}

describe('the files for everybody (deck/publish/export.py)', () => {
  it('has the eleven names people have', () => {
    expect([...FILES].sort()).toEqual([
      'drawings.zip', 'say-english-conversations.csv', 'say-english-phrasebook.pdf', 'say-english-phrases.csv', 'say-english-words.csv', 'say-english.json',
      'say-khmer-conversations.csv', 'say-khmer-phrasebook.pdf', 'say-khmer-phrases.csv', 'say-khmer-words.csv', 'say-khmer.json',
    ])
  })

  it('goes out as what it is, at both apps’ addresses', async () => {
    const { get } = start()
    for (const [name, type, saved] of [
      ['say-khmer-phrasebook.pdf', 'application/pdf', null],
      ['say-english-words.csv', 'text/csv; charset=utf-8', 'attachment; filename="say-english-words.csv"'],
      ['say-khmer.json', 'application/json; charset=utf-8', null],
    ] as const)
      for (const host of [KM, `en.${KM}`]) {
        const res = await get(name, {}, host)
        expect([res.status, res.headers.get('content-type'), res.headers.get('content-disposition')], name).toEqual([200, type, saved])
        expect(res.headers.get('cache-control')).toBe('public, max-age=3600')
        const text = await res.text()
        expect(text).toBe(name.endsWith('.pdf') ? BOOK : name)
        expect(res.headers.get('content-length')).toBe(String(text.length))
        expect(res.headers.get('x-robots-tag')).toBeNull()
      }
    expect((await start(`https://staging.${KM}`).get('say-khmer.json')).headers.get('x-robots-tag')).toBe('noindex')
  })

  it('the names from before the apps had new ones lead to the files of today', async () => {
    const { get } = start()
    for (const [was, now] of [['khmer-daily-phrasebook.pdf', 'say-khmer-phrasebook.pdf'], ['english-daily-words.csv', 'say-english-words.csv'], ['khmer-daily.json', 'say-khmer.json']]) {
      const res = await get(was!)
      expect([res.status, res.headers.get('location')]).toEqual([301, `/files/${now}`])
    }
  })

  it('a file that isn’t one or isn’t there is a 404 with the list, never the app', async () => {
    const { get } = start()
    for (const name of ['drawings.zip', 'made.json', 'say-khmer.pdf', 'khmer-daily.pdf', '', '..%2fdeck.json', 'say-khmer.json/more']) {
      const res = await get(name)
      expect(res.status, name).toBe(404)
      expect(await res.text()).toBe('the list')
    }
    expect((await start(undefined, false).get('drawings.zip')).status).toBe(404)
  })

  it('asks again with the version it has: 304 until there’s a new one, without a restart', async () => {
    const { get, contentDir } = start()
    const etag = (await get('say-khmer-phrasebook.pdf', {}, KM, 'HEAD')).headers.get('etag')!
    for (const tag of [etag, etag.replace(/"$/, '-gzip"')]) expect((await get('say-khmer-phrasebook.pdf', { 'if-none-match': tag })).status).toBe(304)
    const file = path.join(contentDir, 'files/say-khmer-phrasebook.pdf')
    writeFileSync(`${file}.new`, 'a new book')
    renameSync(`${file}.new`, file)
    expect(await (await get('say-khmer-phrasebook.pdf', { 'if-none-match': etag })).text()).toBe('a new book')
  })

  it('a download that broke off goes on where it was, but only with the same version', async () => {
    const { get } = start()
    const part = await get('say-khmer-phrasebook.pdf', { range: 'bytes=4-7' })
    expect([part.status, part.headers.get('content-range'), part.headers.get('content-length'), await part.text()]).toEqual([206, `bytes 4-7/${BOOK.length}`, '4', 'book'])
    const etag = part.headers.get('etag')!
    expect(await (await get('say-khmer-phrasebook.pdf', { range: 'bytes=10-', 'if-range': etag })).text()).toBe(BOOK.slice(10))
    const other = await get('say-khmer-phrasebook.pdf', { range: 'bytes=10-', 'if-range': '"older"' })
    expect([other.status, await other.text()]).toEqual([200, BOOK])
    expect((await get('say-khmer-phrasebook.pdf', { range: 'bytes=999-' })).status).toBe(416)
  })

  it('a download that was given up is over, so its file is closed', async () => {
    const { app, contentDir } = start()
    truncateSync(path.join(contentDir, 'files/say-khmer.json'), 5_000_000) // longer than what is read at once
    const phone = new AbortController()
    const get = () => app.request(`https://${KM}/files/say-khmer.json`, { signal: phone.signal })
    const begun = await get()
    phone.abort()
    await expect(begun.arrayBuffer()).rejects.toThrow()
    expect((await get()).body).toBeNull()
  })
})
