// NEWS2, checked row by row against Chart 1 of the Royal College of Physicians report (2017), page 29.
export interface News2Input { rr?: number; spo2?: number; onOxygen?: boolean; sbp?: number; pulse?: number; level?: 'A' | 'C' | 'V' | 'P' | 'U'; temp?: number; scale2: boolean }
export type Band = 'low' | 'single 3' | 'medium' | 'high'
export interface News2 { total: number; band: Band; parts: Record<'rr' | 'spo2' | 'onOxygen' | 'sbp' | 'pulse' | 'level' | 'temp', number> }

/** `steps` are [highest value, score], from the lowest up. Above the last step scores `rest`. */
const score = (value: number, steps: [number, number][], rest: number) => steps.find(([highest]) => value <= highest)?.[1] ?? rest

/** Temperature is in Celsius with one decimal. No score at all while anything is missing. */
export function news2({ rr, spo2, onOxygen, sbp, pulse, level, temp, scale2 }: News2Input): News2 | undefined {
  if (rr === undefined || spo2 === undefined || onOxygen === undefined || sbp === undefined || pulse === undefined || level === undefined || temp === undefined) return undefined
  const parts = {
    rr: score(rr, [[8, 3], [11, 1], [20, 0], [24, 2]], 3),
    spo2: !scale2 ? score(spo2, [[91, 3], [93, 2], [95, 1]], 0)
      : score(spo2, [[83, 3], [85, 2], [87, 1], [92, 0], ...(onOxygen ? [[94, 1], [96, 2]] as [number, number][] : [])], onOxygen ? 3 : 0),
    onOxygen: onOxygen ? 2 : 0,
    sbp: score(sbp, [[90, 3], [100, 2], [110, 1], [219, 0]], 3),
    pulse: score(pulse, [[40, 3], [50, 1], [90, 0], [110, 1], [130, 2]], 3),
    level: level === 'A' ? 0 : 3,
    temp: score(temp, [[35, 3], [36, 1], [38, 0], [39, 1]], 2),
  }
  const total = Object.values(parts).reduce((a, b) => a + b)
  return { total, band: total >= 7 ? 'high' : total >= 5 ? 'medium' : Object.values(parts).includes(3) ? 'single 3' : 'low', parts }
}
