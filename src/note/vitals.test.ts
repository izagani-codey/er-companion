import { expect, test } from 'vitest'
import { blankVitals } from '../templates/admission'
import type { Measure, SugarUnit, TempUnit } from '../types'
import { atTime, checkMeasure, checkVital, clock, inOtherUnit, switchUnit, typeTemp, vitalsText } from './vitals'

const temp = (typed: string, unit: TempUnit = '°C'): Measure<TempUnit> => ({ typed, unit, was: '' })
const sugar = (typed: string, unit: SugarUnit = 'mg/dL'): Measure<SugarUnit> => ({ typed, unit, was: '' })

test.each([
  ['rr', '0', '80', '-1', '81'], ['spo2', '40', '100', '39', '101'], ['sbp', '30', '300', '29', '301'],
  ['dbp', '10', '200', '9', '201'], ['pulse', '10', '300', '9', '301'], ['litres', '0.1', '60', '0', '61'],
] as const)('%s accepts its limits and rejects just outside them', (key, low, high, under, over) => {
  expect(checkVital(key, low)).toBe('ok')
  expect(checkVital(key, high)).toBe('ok')
  expect(checkVital(key, under)).toBe('impossible')
  expect(checkVital(key, over)).toBe('impossible')
})

test.each([
  [temp('25'), temp('45'), temp('24.9'), temp('45.1')], [temp('77', '°F'), temp('113', '°F'), temp('76.9', '°F'), temp('113.1', '°F')],
  [sugar('10'), sugar('1000'), sugar('9'), sugar('1001')], [sugar('0.6', 'mmol/L'), sugar('55.5', 'mmol/L'), sugar('0.5', 'mmol/L'), sugar('55.6', 'mmol/L')],
])('%j and %j are possible, just outside them is not', (low, high, under, over) => {
  expect(checkMeasure(low)).toBe('ok')
  expect(checkMeasure(high)).toBe('ok')
  expect(checkMeasure(under)).toBe('impossible')
  expect(checkMeasure(over)).toBe('impossible')
})

test('text that is not a plain number is impossible, blank is blank', () => {
  expect(checkVital('pulse', '11o')).toBe('impossible')
  expect(checkVital('pulse', '1e2')).toBe('impossible')
  expect(checkVital('pulse', '  ')).toBe('blank')
  expect(checkMeasure(temp(' '))).toBe('blank')
})

test('converts temperature and blood sugar', () => {
  expect(inOtherUnit(temp('37'))).toBe('98.6')
  expect(inOtherUnit(temp('100.4', '°F'))).toBe('38.0')
  expect(inOtherUnit(sugar('110'))).toBe('6.1')
  expect(inOtherUnit(sugar('20', 'mmol/L'))).toBe('360')
})

test('switching the unit twice gives back exactly what was typed', () => {
  for (const m of [temp('98.7', '°F'), temp('37.9'), sugar('111'), sugar('6.15', 'mmol/L')]) {
    expect(switchUnit(switchUnit(m))).toMatchObject({ typed: m.typed, unit: m.unit })
  }
})

test('a temperature typed in the other unit is recognised, because the two ranges never overlap', () => {
  expect(typeTemp(temp(''), '98.6')).toEqual(temp('98.6', '°F'))
  expect(typeTemp(temp('', '°F'), '37.5')).toEqual(temp('37.5', '°C'))
  expect(typeTemp(temp(''), '9')).toEqual(temp('9', '°C'))
})

test('prints a full set with units', () => {
  expect(vitalsText({ ...blankVitals, sbp: '100', dbp: '65', pulse: '118', rr: '22', spo2: '96', oxygen: 'oxygen', litres: '4', temp: temp('38.7'), grbs: sugar('110'), mind: 'drowsy but rousable' }))
    .toBe('BP 100/65 mmHg (MAP 77), HR 118 bpm, RR 22/min, SpO2 96% on oxygen 4 L, T 38.7 °C, GRBS 110 mg/dL (6.1 mmol/L), drowsy but rousable')
})

test('blood sugar prints in both units, starting with the one typed', () => {
  expect(vitalsText({ ...blankVitals, grbs: sugar('20', 'mmol/L') })).toBe('GRBS 20 mmol/L (360 mg/dL)')
})

test('prints how the patient is breathing, with or without a saturation', () => {
  expect(vitalsText({ ...blankVitals, spo2: '98', oxygen: 'room air' })).toBe('SpO2 98% on room air')
  expect(vitalsText({ ...blankVitals, spo2: '98', oxygen: 'intubated' })).toBe('SpO2 98% intubated')
  expect(vitalsText({ ...blankVitals, oxygen: 'room air' })).toBe('On room air')
  expect(vitalsText({ ...blankVitals, spo2: '98', oxygen: 'oxygen', litres: '400' })).toBe('SpO2 98% on oxygen')
})

test('leaves out what is blank, half typed or impossible', () => {
  expect(vitalsText({ ...blankVitals, sbp: '100', pulse: '1180', rr: '22', spo2: '96', temp: temp('55'), grbs: sugar('5.5') })).toBe('RR 22/min, SpO2 96%')
})

test('leaves out a blood pressure whose lower number is not below the upper one', () => {
  expect(vitalsText({ ...blankVitals, sbp: '65', dbp: '100', rr: '22' })).toBe('RR 22/min')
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
  for (const typed of ['24:00', '18:60', '18', 'noon', '13:00 pm', '0:30 am']) expect(atTime(typed, now)).toBeUndefined()
})

test('shows times on a 12-hour clock', () => {
  const show = (h: number, m: number) => clock(new Date(2026, 11, 25, h, m).getTime())
  expect([show(0, 5), show(6, 45), show(11, 59), show(12, 0), show(18, 45), show(23, 59)]).toEqual(['12:05 AM', '6:45 AM', '11:59 AM', '12:00 PM', '6:45 PM', '11:59 PM'])
})

test('AM and PM are taken as typed, on the nearest day', () => {
  const now = new Date(2026, 11, 25, 22, 0).getTime()
  for (const typed of ['6:45 PM', '6:45pm', '645p', '18:45']) expect(atTime(typed, now)).toBe(new Date(2026, 11, 25, 18, 45).getTime())
  expect(atTime('12:10 am', now)).toBe(new Date(2026, 11, 26, 0, 10).getTime())
  expect(atTime('12:10 pm', now)).toBe(new Date(2026, 11, 25, 12, 10).getTime())
  expect(atTime('7 pm', now)).toBe(new Date(2026, 11, 25, 19, 0).getTime())
})

test('without AM or PM, vital signs mean the last such time and a review means the next', () => {
  const now = new Date(2026, 11, 25, 22, 0).getTime()
  expect(atTime('9:30', now, 'past')).toBe(new Date(2026, 11, 25, 21, 30).getTime())
  expect(atTime('9:30', now, 'future')).toBe(new Date(2026, 11, 26, 9, 30).getTime())
  expect(atTime('1:15', now, 'future')).toBe(new Date(2026, 11, 26, 1, 15).getTime())
  expect(atTime('10:05', now, 'past')).toBe(new Date(2026, 11, 25, 22, 5).getTime())
  expect(atTime('9:55', now, 'future')).toBe(new Date(2026, 11, 25, 21, 55).getTime())
})

test('the time of a note is never in the future, and reaches a whole day back', () => {
  const now = new Date(2026, 11, 26, 0, 20).getTime()
  expect(atTime('11:40 pm', now, 'before')).toBe(new Date(2026, 11, 25, 23, 40).getTime())
  expect(atTime('9:30 am', now, 'before')).toBe(new Date(2026, 11, 25, 9, 30).getTime())
  expect(atTime('18:45', now, 'before')).toBe(new Date(2026, 11, 25, 18, 45).getTime())
  expect(atTime('12:10 am', now, 'before')).toBe(new Date(2026, 11, 26, 0, 10).getTime())
  expect(atTime('9:30', now, 'before')).toBe(new Date(2026, 11, 25, 21, 30).getTime())
})
