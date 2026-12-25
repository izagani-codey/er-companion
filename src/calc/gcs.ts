import type { Gcs } from '../types'

export function gcs({ eyes, verbal, motor }: Gcs): { text: string; total?: number; airwayAtRisk: boolean } | undefined {
  if (eyes === undefined || verbal === undefined || motor === undefined) return undefined
  const parts = `E${eyes} V${verbal} M${motor}`
  if (eyes === 'NT' || verbal === 'NT' || motor === 'NT') return { text: parts, total: undefined, airwayAtRisk: false }
  const total = eyes + verbal + motor
  return { text: `${total} (${parts})`, total, airwayAtRisk: total <= 8 }
}
