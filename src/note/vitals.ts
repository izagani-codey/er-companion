import type { VitalSet } from '../types'

// Limits agreed on 25 Dec 2026, except diastolic, which is our addition.
const limits = { sbp: [30, 300], dbp: [10, 200], pulse: [10, 300], rr: [0, 80], spo2: [40, 100], temp: [25, 45] } as const
export type VitalKey = keyof typeof limits

export const mindText = { A: 'Alert', C: 'New confusion', V: 'Responds to voice', P: 'Responds to pain', U: 'Unresponsive' }

export function checkVital(key: VitalKey, typed: string): 'blank' | 'ok' | 'impossible' {
  const t = typed.trim()
  if (!t) return 'blank'
  const [low, high] = limits[key]
  return /^\d+(\.\d+)?$/.test(t) && +t >= low && +t <= high ? 'ok' : 'impossible'
}

export const bpFits = (v: VitalSet) => checkVital('sbp', v.sbp) === 'ok' && checkVital('dbp', v.dbp) === 'ok' && +v.dbp < +v.sbp

export function vitalsText(v: VitalSet): string {
  const ok = (key: VitalKey) => checkVital(key, v[key]) === 'ok'
  return [
    bpFits(v) && `BP ${v.sbp.trim()}/${v.dbp.trim()}`,
    ok('pulse') && `HR ${v.pulse.trim()}`,
    ok('rr') && `RR ${v.rr.trim()}`,
    ok('spo2') && `SpO2 ${v.spo2.trim()}%${v.oxygen && ` ${v.oxygen}`}`,
    ok('temp') && `T ${v.temp.trim()}`,
    v.mind && mindText[v.mind],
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
