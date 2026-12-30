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

/** The value in the unit asked for. Unchanged, or converted with that unit's usual decimals. */
export const inUnit = (m: Measure<AnyUnit>, unit: AnyUnit) => (m.unit === unit ? m.typed.trim() : inOtherUnit(m))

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

export const meanPressure = (v: VitalSet) => Math.round((+v.sbp + 2 * +v.dbp) / 3)

export function vitalsText(v: VitalSet): string {
  const ok = (key: VitalKey) => checkVital(key, v[key]) === 'ok'
  const litres = ok('litres') ? ` ${v.litres.trim()} L` : ''
  const breathing = { '': '', 'room air': 'on room air', oxygen: `on oxygen${litres}`, intubated: 'intubated' }[v.oxygen]
  const alone = breathing && breathing[0]!.toUpperCase() + breathing.slice(1)
  return [
    bpFits(v) && `BP ${v.sbp.trim()}/${v.dbp.trim()} mmHg (MAP ${meanPressure(v)})`,
    ok('pulse') && `HR ${v.pulse.trim()} bpm`,
    ok('rr') && `RR ${v.rr.trim()}/min`,
    ok('spo2') ? `SpO2 ${v.spo2.trim()}% ${breathing}`.trim() : alone,
    checkMeasure(v.temp) === 'ok' && `T ${v.temp.typed.trim()} ${v.temp.unit}`,
    checkMeasure(v.grbs) === 'ok' && `GRBS ${v.grbs.typed.trim()} ${v.grbs.unit} (${inOtherUnit(v.grbs)} ${otherUnit(v.grbs.unit)})`,
    v.mind.trim(),
  ].filter(Boolean).join(', ')
}

const HOUR = 60 * 60 * 1000
const two = (n: number) => String(n).padStart(2, '0')
export const clock = (at: number) => { const d = new Date(at), h = d.getHours(); return `${h % 12 || 12}:${two(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}` }

/**
 * Reads "6:45 pm", "645p", "7 pm" or "18:45", on the day nearest to `reference`, so night shifts cross midnight correctly.
 * "6:45" alone could be morning or evening: it means the last one before now, or for a review ('future') the next one.
 * 'before' is for the time of a note: like 'past', and with AM or PM it is never in the future either.
 */
export function atTime(typed: string, reference: number, look: 'past' | 'future' | 'before' = 'past'): number | undefined {
  const [, hours, minutes, half] = typed.trim().match(/^(\d{1,2}?)(?:[:.]?(\d\d))?\s*(?:([ap])m?)?$/i) ?? []
  if (hours === undefined || (minutes === undefined && !half)) return undefined
  const [h, m] = [+hours, +(minutes ?? 0)]
  if (m > 59 || h > 23 || (half && (h < 1 || h > 12))) return undefined
  const on = (hour: number, from: number, to: number) => {
    const at = new Date(reference).setHours(hour, m, 0, 0)
    return [at - 24 * HOUR, at, at + 24 * HOUR].find(t => t - reference > from * HOUR && t - reference <= to * HOUR)
  }
  const slack = 1 / 6 // ten minutes, for clocks that differ a little
  const day = look === 'before' ? [slack - 24, slack] as const : [-12, 12] as const
  if (half) return on((h % 12) + (/p/i.test(half) ? 12 : 0), ...day)
  if (h === 0 || h > 12 || hours.startsWith('0')) return on(h, ...day)
  const [from, to] = look !== 'future' ? [slack - 12, slack] : [-slack, 12 - slack]
  return on(h % 12, from, to) ?? on((h % 12) + 12, from, to)
}
