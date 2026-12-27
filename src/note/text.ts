import { clock } from './vitals'

export interface Line { text: string; missing?: true; carried?: true }

const two = (n: number) => String(n).padStart(2, '0')
const day = (at: number) => { const d = new Date(at); return `${two(d.getDate())}/${two(d.getMonth() + 1)}` }
export const date = (at: number) => `${day(at)}/${new Date(at).getFullYear()}`
/** The time, with the day in front when it is not the same day as `reference`. */
export const when = (at: number, reference: number) => (date(at) === date(reference) ? clock(at) : `${day(at)} ${clock(at)}`)

export const linesOf = (typed: string) => typed.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
