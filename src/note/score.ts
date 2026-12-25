import { news2, type News2 } from '../calc/news2'
import type { Patient, VitalSet } from '../types'
import { checkMeasure, checkVital, inUnit, type VitalKey } from './vitals'

const names = { rr: 'resp rate', spo2: 'SpO₂', sbp: 'BP', pulse: 'pulse' }

/** Years, 0 for a baby or child counted in months, weeks or days, nothing if it cannot be read. */
function years(age: string): number | undefined {
  const [, n, unit = ''] = age.trim().match(/^(\d+)\s*([a-z]*)/i) ?? []
  if (n === undefined) return undefined
  return unit === '' || /^y/i.test(unit) ? +n : /^[mwd]/i.test(unit) ? 0 : undefined
}

/** The NEWS2 score of a set of vital signs, or why there is none. It never guesses a missing value. */
export function scoreOf(p: Patient, v: VitalSet): News2 | { why: string } {
  const age = years(p.age)
  if (age !== undefined && age < 16) return { why: 'Not for patients under 16' }
  if (p.pregnant) return { why: 'Not for pregnant patients' }
  if (v.oxygen === 'intubated') return { why: 'Not for intubated patients' }

  const number = (key: VitalKey) => (checkVital(key, v[key]) === 'ok' ? +v[key] : undefined)
  const values = { rr: number('rr'), spo2: number('spo2'), sbp: number('sbp'), pulse: number('pulse') }
  const level = v.level || (v.mind.trim().toLowerCase() === 'alert' ? 'A' : undefined)
  const temp = checkMeasure(v.temp) === 'ok' ? +inUnit(v.temp, '°C') : undefined
  const needs = [
    age === undefined && 'age', ...(['rr', 'spo2'] as const).map(k => values[k] === undefined && names[k]), !v.oxygen && 'breathing',
    ...(['sbp', 'pulse'] as const).map(k => values[k] === undefined && names[k]), !level && 'level', temp === undefined && 'temp',
  ].filter(Boolean)
  const score = news2({ ...values, level, temp, onOxygen: v.oxygen === '' ? undefined : v.oxygen === 'oxygen', scale2: p.scale2 })
  return score && !needs.length ? score : { why: `Needs ${needs.join(', ')}` }
}

export const bandText = { low: 'low', 'single 3': 'one sign scores 3, urgent review', medium: 'medium', high: 'high' }

export function scoreText(p: Patient, v: VitalSet): string {
  const s = scoreOf(p, v)
  return 'why' in s ? '' : `NEWS2 ${s.total} (${bandText[s.band]}${p.scale2 ? ', SpO2 scale 2' : ''})`
}

/** What moved between two sets of vital signs. Only values present in both are compared. */
export function trendText(p: Patient, before: VitalSet, now: VitalSet): string | undefined {
  const pairs: [string, string | undefined, string | undefined, string?][] = []
  const has = (v: VitalSet, key: VitalKey) => (checkVital(key, v[key]) === 'ok' ? v[key].trim() : undefined)
  const bp = (v: VitalSet) => (has(v, 'sbp') && has(v, 'dbp') ? `${has(v, 'sbp')}/${has(v, 'dbp')}` : undefined)
  pairs.push(['BP', bp(before), bp(now)], ['HR', has(before, 'pulse'), has(now, 'pulse')], ['RR', has(before, 'rr'), has(now, 'rr')])
  const percent = (v: VitalSet) => { const s = has(v, 'spo2'); return s && `${s}%` }
  pairs.push(['SpO2', percent(before), percent(now)])
  for (const [name, a, b] of [['T', before.temp, now.temp], ['GRBS', before.grbs, now.grbs]] as const) {
    if (checkMeasure(a) === 'ok' && checkMeasure(b) === 'ok') pairs.push([name, inUnit(a, b.unit), b.typed.trim(), ` ${b.unit}`])
  }
  const total = (v: VitalSet) => { const s = scoreOf(p, v); return 'why' in s ? undefined : String(s.total) }
  pairs.push(['NEWS2', total(before), total(now)])
  const both = pairs.filter(([, a, b]) => a !== undefined && b !== undefined)
  if (!both.length) return undefined
  return both.filter(([, a, b]) => a !== b).map(([name, a, b, unit = '']) => `${name} ${a} to ${b}${unit}`).join(', ') || 'no change'
}
