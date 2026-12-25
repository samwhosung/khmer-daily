// What a flight does to the days somebody has practiced (lib/zones.ts): nothing.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { StudyEvent } from '@shared/api'
import { activityOf, dayStart, streakOf } from '@web/lib/day'
import { clockThen, forgetZones, zones, type Stay } from '@web/lib/zones'

const HERE = Intl.DateTimeFormat().resolvedOptions().timeZone
/** A time zone about half a day from the one the tests run in, whatever that is. */
const FAR = Math.abs(new Date(2026, 0, 1).getTimezoneOffset()) > 360 && new Date(2026, 0, 1).getTimezoneOffset() < 0 ? 'America/New_York' : 'Asia/Phnom_Penh'
const s = { dayStartsAtHour: 4 }
const clock = new Intl.DateTimeFormat('en-US', { timeZone: FAR, hourCycle: 'h23', day: 'numeric', hour: 'numeric' })
const hourThere = (at: number) => Number(clock.formatToParts(at).find((p) => p.type === 'hour')!.value)
const HOUR = 3_600_000

beforeEach(() => {
  const kept = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) })
  forgetZones()
})

/** 60 days in a row in the far place, by turns in the morning and late in the evening, until he flew here. */
function practiced(): { events: StudyEvent[]; flew: number } {
  let at = Date.UTC(2026, 0, 5)
  while (hourThere(at) !== 9) at += HOUR
  const events = Array.from({ length: 60 }, (_, i): StudyEvent => ({ id: `${i}`, cardId: `a${i}:listen`, kind: 'review', rating: 3, at: at + i * 24 * HOUR + (i % 2) * 13 * HOUR, deviceId: 'd' }))
  return { events, flew: events.at(-1)!.at + 12 * HOUR }
}

describe('the days somebody has practiced', () => {
  it('are the same after a long flight', () => {
    const { events, flew } = practiced()
    localStorage.setItem('kd-zones', JSON.stringify([{ from: 0, zone: FAR }, { from: flew, zone: HERE }]))
    const days = activityOf(events, s, 'km')
    expect(days.size).toBe(60)
    expect(streakOf(days, s, flew + 2 * HOUR).longest).toBe(60)
  })

  it('and without knowing where he was, some would fall on one day', () => {
    expect(activityOf(practiced().events, s, 'km').size).toBeLessThan(60)
  })
})

describe('where this phone was', () => {
  it('is written down once, and again after a flight', () => {
    expect(zones()).toEqual([{ from: 0, zone: HERE }])
    expect(zones()).toBe(zones())
    localStorage.setItem('kd-zones', JSON.stringify([{ from: 0, zone: FAR }]))
    forgetZones()
    expect(zones(5000)).toEqual([{ from: 0, zone: FAR }, { from: 5000, zone: HERE }])
    expect(JSON.parse(localStorage.getItem('kd-zones')!)).toHaveLength(2)
  })

  it('broken or unknown, it changes nothing', () => {
    localStorage.setItem('kd-zones', 'x{')
    expect(zones()).toEqual([{ from: 0, zone: HERE }])
    const odd: Stay[] = [{ from: 0, zone: 'Moon/Crater' }, { from: 10 * HOUR, zone: HERE }]
    expect(clockThen(odd)(HOUR)).toBe(HOUR)
    expect(clockThen([])(HOUR)).toBe(HOUR)
  })

  it('an answer has the date and time it had for him', () => {
    const at = Date.UTC(2026, 5, 10, 3, 20)
    const then = new Date(clockThen([{ from: 0, zone: FAR }, { from: at + 1, zone: HERE }])(at))
    expect([then.getHours(), then.getMinutes()]).toEqual([hourThere(at), 20])
    expect(dayStart(then.getTime(), s)).toBeLessThanOrEqual(then.getTime())
  })
})
