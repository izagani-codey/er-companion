import type { Measure, SugarUnit, TempUnit, VitalSet } from '../types'

// Agreed on 25 Dec 2026, except diastolic, litres and blood sugar, which are our additions.
const limits = { sbp: [30, 300], dbp: [10, 200], pulse: [10, 300], rr: [0, 80], spo2: [40, 100], litres: [0.1, 60] } as const
export type VitalKey = keyof typeof limits

export type Check = 'blank' | 'ok' | 'impossible'

export function checkNumber(typed: string, [low, high]: readonly [number, number]): Check {
  const t = typed.trim()
  if (!t) return 'blank'
  return /^[-+]?\d+(\.\d+)?$/.test(t) && +t >= low && +t <= high ? 'ok' : 'impossible'
}
export const checkVital = (key: VitalKey, typed: string) => checkNumber(typed, limits[key])

interface Unit { limits: readonly [number, number]; other: TempUnit | SugarUnit; convert: (n: number) => number; otherDigits: number }
const units: Record<TempUnit | SugarUnit, Unit> = {
  '°C': { limits: [25, 45], other: '°F', convert: c => c * 1.8 + 32, otherDigits: 1 },
  '°F': { limits: [77, 113], other: '°C', convert: f => (f - 32) / 1.8, otherDigits: 1 },
  'mg/dL': { limits: [10, 1000], other: 'mmol/L', convert: mg => mg / 18.016, otherDigits: 1 },
  'mmol/L': { limits: [0.6, 55.5], other: 'mg/dL', convert: mmol => mmol * 18.016, otherDigits: 0 },
}
type AnyUnit = TempUnit | SugarUnit

export const checkMeasure = (m: Measure<AnyUnit>) => checkNumber(m.typed, units[m.unit].limits)
export const otherUnit = <U extends AnyUnit>(unit: U) => units[unit].other as U
export const inOtherUnit = (m: Measure<AnyUnit>) => units[m.unit].convert(+m.typed).toFixed(units[m.unit].otherDigits)

/** Converts what is typed. Switching back gives exactly the original, not a rounded copy. */
export function switchUnit<U extends AnyUnit>(m: Measure<U>): Measure<U> {
  const typed = m.was || (checkMeasure(m) === 'ok' ? inOtherUnit(m) : m.typed)
  return { typed, unit: otherUnit(m.unit), was: m.typed }
}

/** Celsius and Fahrenheit ranges never overlap, so a temperature typed in the other unit is certain. Blood sugar is not, so it only warns. */
export function typeTemp(m: Measure<TempUnit>, typed: string): Measure<TempUnit> {
  const next = { typed, unit: m.unit, was: '' }
  const other = { ...next, unit: otherUnit(m.unit) }
  return checkMeasure(next) === 'impossible' && checkMeasure(other) === 'ok' ? other : next
}

export const bpFits = (v: VitalSet) => checkVital('sbp', v.sbp) === 'ok' && checkVital('dbp', v.dbp) === 'ok' && +v.dbp < +v.sbp

export function vitalsText(v: VitalSet): string {
  const ok = (key: VitalKey) => checkVital(key, v[key]) === 'ok'
  const litres = ok('litres') ? ` ${v.litres.trim()} L` : ''
  const breathing = { '': '', 'room air': 'on room air', oxygen: `on oxygen${litres}`, intubated: 'intubated' }[v.oxygen]
  const alone = breathing && breathing[0]!.toUpperCase() + breathing.slice(1)
  return [
    bpFits(v) && `BP ${v.sbp.trim()}/${v.dbp.trim()} mmHg`,
    ok('pulse') && `HR ${v.pulse.trim()} bpm`,
    ok('rr') && `RR ${v.rr.trim()}/min`,
    ok('spo2') ? `SpO2 ${v.spo2.trim()}% ${breathing}`.trim() : alone,
    checkMeasure(v.temp) === 'ok' && `T ${v.temp.typed.trim()} ${v.temp.unit}`,
    checkMeasure(v.grbs) === 'ok' && `GRBS ${v.grbs.typed.trim()} ${v.grbs.unit} (${inOtherUnit(v.grbs)} ${otherUnit(v.grbs.unit)})`,
    v.mind.trim(),
  ].filter(Boolean).join(', ')
}

const DAY = 24 * 60 * 60 * 1000

/** Turns "18:45", "1845" or "18.45" into a moment on the day nearest to `reference`, so night shifts cross midnight correctly. */
export function atTime(typed: string, reference: number): number | undefined {
  const [, h, m] = typed.trim().match(/^([01]?\d|2[0-3])[:.]?([0-5]\d)$/) ?? []
  if (h === undefined || m === undefined) return undefined
  const at = new Date(reference).setHours(+h, +m, 0, 0)
  if (at - reference > DAY / 2) return at - DAY
  if (reference - at > DAY / 2) return at + DAY
  return at
}
