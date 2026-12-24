import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { freshFirst, lately, LATELY_MAX, remember, seeded, shuffle } from '@web/lib/play/round'

const ids = (n: number, from = 0) => Array.from({ length: n }, (_, i) => ({ id: `p${i + from}` }))
const names = (xs: { id: string }[]) => xs.map((x) => x.id)

/** A phone's localStorage. */
function storage() {
  const data = new Map<string, string>()
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
}
let store: ReturnType<typeof storage>
beforeEach(() => vi.stubGlobal('localStorage', (store = storage())))
afterEach(() => vi.unstubAllGlobals())

describe('seeded chance', () => {
  it('the same seed shuffles the same way, another one differently; nothing is lost and the list stays as it was', () => {
    const items = ids(20)
    expect(shuffle(items, seeded(7))).toEqual(shuffle(items, seeded(7)))
    expect(shuffle(items, seeded(7))).not.toEqual(shuffle(items, seeded(8)))
    expect(new Set(shuffle(items, seeded(7)))).toEqual(new Set(items))
    expect(items).toEqual(ids(20))
  })
})

describe('not lately', () => {
  it('each game remembers its own last 60, the latest last, each once', () => {
    remember('mix', 'a', 'b')
    remember('mix', 'a')
    remember('pictures', 'z')
    expect(lately('mix')).toEqual(['b', 'a'])
    expect(lately('pictures')).toEqual(['z'])
    remember('mix', ...names(ids(LATELY_MAX)))
    expect(lately('mix')).toEqual(names(ids(LATELY_MAX)))
  })

  it('works without storage, or with something else in it', () => {
    store.data.set('kd-play-mix', '{"a":1}')
    expect(lately('mix')).toEqual([])
    store.data.set('kd-play-mix', '[1,"a"')
    expect(lately('mix')).toEqual([])
    vi.stubGlobal('localStorage', undefined)
    expect(lately('mix')).toEqual([])
    expect(() => remember('mix', 'a')).not.toThrow()
  })

  it('brings what he hasn’t had lately first, then what he had longest ago', () => {
    const used = ['p3', 'p1', 'gone', 'p2']
    for (const seed of [1, 2, 3]) {
      const order = names(freshFirst(ids(8), used, seeded(seed)))
      expect(new Set(order.slice(0, 5))).toEqual(new Set(['p0', 'p4', 'p5', 'p6', 'p7']))
      expect(order.slice(5)).toEqual(['p3', 'p1', 'p2'])
    }
  })

  it('two rounds in a row from 25 phrases share none', () => {
    const first = freshFirst(ids(25), lately('comebacks'), seeded(1)).slice(0, 10)
    remember('comebacks', ...names(first))
    const second = freshFirst(ids(25), lately('comebacks'), seeded(2)).slice(0, 10)
    expect(names(second).filter((id) => names(first).includes(id))).toEqual([])
  })
})
