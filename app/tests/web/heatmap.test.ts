import { expect, it } from 'vitest'
import { usualPhrases } from '@web/components/stats/Heatmap'

it('usualPhrases: the calendar’s measure is a usual day, whatever one huge day or the days off say', () => {
  const days = (...n: number[]) => n.map((phrases) => ({ phrases }))
  expect(usualPhrases(days(0, 20, 0, 22, 18, 250, 0))).toBe(22)
  expect(usualPhrases(days(0, 7, 0))).toBe(7)
  expect(usualPhrases(days(0, 0))).toBe(1)
})
