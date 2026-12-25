import { expect, test } from 'vitest'
import { blankVitals } from '../templates/admission'
import { atTime, checkVital, vitalsText } from './vitals'

test.each([
  ['rr', '0', '80', '-1', '81'], ['spo2', '40', '100', '39', '101'], ['sbp', '30', '300', '29', '301'],
  ['dbp', '10', '200', '9', '201'], ['pulse', '10', '300', '9', '301'], ['temp', '25', '45', '24.9', '45.1'],
] as const)('%s accepts its limits and rejects just outside them', (key, low, high, under, over) => {
  expect(checkVital(key, low)).toBe('ok')
  expect(checkVital(key, high)).toBe('ok')
  expect(checkVital(key, under)).toBe('impossible')
  expect(checkVital(key, over)).toBe('impossible')
})

test('text that is not a plain number is impossible, blank is blank', () => {
  expect(checkVital('pulse', '11o')).toBe('impossible')
  expect(checkVital('pulse', '1e2')).toBe('impossible')
  expect(checkVital('pulse', '  ')).toBe('blank')
})

test('prints a full set in the order of the spec example', () => {
  expect(vitalsText({ ...blankVitals, sbp: '100', dbp: '65', pulse: '118', rr: '22', spo2: '96', oxygen: 'air', temp: '38.7', mind: 'A' }))
    .toBe('BP 100/65, HR 118, RR 22, SpO2 96% air, T 38.7, Alert')
})

test('leaves out what is blank, half typed or impossible', () => {
  expect(vitalsText({ ...blankVitals, sbp: '100', pulse: '1180', rr: '22', spo2: '96' })).toBe('RR 22, SpO2 96%')
})

test('leaves out a blood pressure whose lower number is not below the upper one', () => {
  expect(vitalsText({ ...blankVitals, sbp: '65', dbp: '100', rr: '22' })).toBe('RR 22')
})

test('a typed time lands on the nearest day, either side of midnight', () => {
  const lateEvening = new Date(2026, 11, 25, 23, 50).getTime()
  const justAfter = new Date(2026, 11, 26, 0, 20).getTime()
  expect(atTime('18:45', lateEvening)).toBe(new Date(2026, 11, 25, 18, 45).getTime())
  expect(atTime('00:50', lateEvening)).toBe(new Date(2026, 11, 26, 0, 50).getTime())
  expect(atTime('23:40', justAfter)).toBe(new Date(2026, 11, 25, 23, 40).getTime())
  expect(atTime('', lateEvening)).toBeUndefined()
})

test.each(['18:45', '1845', '18.45', ' 18:45 '])('reads the time %j on a 24-hour clock', typed => {
  const now = new Date(2026, 11, 25, 19, 0).getTime()
  expect(atTime(typed, now)).toBe(new Date(2026, 11, 25, 18, 45).getTime())
})

test('reads a morning time without its leading zero, and refuses what is not a time', () => {
  const now = new Date(2026, 11, 25, 9, 0).getTime()
  expect(atTime('8:05', now)).toBe(new Date(2026, 11, 25, 8, 5).getTime())
  expect(atTime('805', now)).toBe(new Date(2026, 11, 25, 8, 5).getTime())
  for (const typed of ['24:00', '18:60', '18', 'noon', '7:30 pm']) expect(atTime(typed, now)).toBeUndefined()
})
