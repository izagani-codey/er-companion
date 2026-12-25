import { expect, test } from 'vitest'
import { news2, type News2Input } from './news2'

const well: Required<News2Input> = { rr: 16, spo2: 98, onOxygen: false, sbp: 120, pulse: 75, level: 'A', temp: 37, scale2: false }

// The eight cases in the spec.
test.each([
  [16, 98, false, 120, 75, 'A', 37.0, false, 0, 'low'], [22, 95, false, 105, 112, 'A', 38.5, false, 7, 'high'], [18, 97, false, 125, 80, 'C', 37.0, false, 3, 'single 3'],
  [26, 90, true, 88, 132, 'V', 39.2, false, 19, 'high'], [18, 90, true, 130, 85, 'A', 37.0, false, 5, 'medium'], [18, 90, true, 130, 85, 'A', 37.0, true, 2, 'low'],
  [18, 95, true, 130, 85, 'A', 37.0, true, 4, 'low'], [18, 95, false, 130, 85, 'A', 37.0, true, 0, 'low'],
] as const)('RR %s SpO2 %s O2 %s SBP %s pulse %s mind %s temp %s scale 2 %s scores %s, %s', (rr, spo2, onOxygen, sbp, pulse, level, temp, scale2, total, band) => {
  expect(news2({ rr, spo2, onOxygen, sbp, pulse, level, temp, scale2 })).toMatchObject({ total, band })
})

// Both sides of every cut-off, read from Chart 1 of the RCP report (2017), page 29.
test.each<[keyof News2Input, [number, number][], Partial<News2Input>?]>([
  ['rr', [[8, 3], [9, 1], [11, 1], [12, 0], [20, 0], [21, 2], [24, 2], [25, 3]]],
  ['spo2', [[91, 3], [92, 2], [93, 2], [94, 1], [95, 1], [96, 0]]],
  ['spo2', [[83, 3], [84, 2], [85, 2], [86, 1], [87, 1], [88, 0], [92, 0], [93, 0], [100, 0]], { scale2: true }],
  ['spo2', [[83, 3], [87, 1], [88, 0], [92, 0], [93, 1], [94, 1], [95, 2], [96, 2], [97, 3]], { scale2: true, onOxygen: true }],
  ['sbp', [[90, 3], [91, 2], [100, 2], [101, 1], [110, 1], [111, 0], [219, 0], [220, 3]]],
  ['pulse', [[40, 3], [41, 1], [50, 1], [51, 0], [90, 0], [91, 1], [110, 1], [111, 2], [130, 2], [131, 3]]],
  ['temp', [[35.0, 3], [35.1, 1], [36.0, 1], [36.1, 0], [38.0, 0], [38.1, 1], [39.0, 1], [39.1, 2]]],
])('%s cut-offs %j', (key, cases, more = {}) => {
  for (const [value, score] of cases) expect([value, news2({ ...well, ...more, [key]: value })?.parts[key as 'rr']]).toEqual([value, score])
})

test('oxygen scores 2, and anything but alert scores 3', () => {
  expect(news2({ ...well, onOxygen: true })?.parts.onOxygen).toBe(2)
  for (const level of ['C', 'V', 'P', 'U'] as const) expect(news2({ ...well, level })?.parts.level).toBe(3)
})

test('gives no score while anything is missing', () => {
  for (const key of ['rr', 'spo2', 'onOxygen', 'sbp', 'pulse', 'level', 'temp'] as const) expect(news2({ ...well, [key]: undefined })).toBeUndefined()
})
