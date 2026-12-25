import { HOURS_48 } from './templates/admission'
import type { Patient } from './types'

export const edited = (p: Patient, now: number): Patient => ({ ...p, expiresAt: Math.max(p.expiresAt, now + HOURS_48) })
export const keepLonger = (p: Patient): Patient => ({ ...p, expiresAt: p.expiresAt + HOURS_48 })
export const expired = (p: Patient, now: number) => now >= p.expiresAt

export const sortForBoard = (list: Patient[]) => [...list].sort((a, b) => (a.nextReviewAt ?? Infinity) - (b.nextReviewAt ?? Infinity) || a.note.createdAt - b.note.createdAt)

export function howLong(ms: number): string {
  const min = Math.floor(ms / 60_000)
  const [h, m] = [Math.floor(min / 60), min % 60]
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`
}

export function whenDue(at: number, now: number): { late: boolean; text: string } {
  if (Math.abs(now - at) < 60_000) return { late: at <= now, text: 'now' }
  return at < now ? { late: true, text: `${howLong(now - at)} late` } : { late: false, text: `in ${howLong(at - now)}` }
}

const label = (p: Patient) => p.bedLabel.trim().toLowerCase()
export const sameLabel = (p: Patient, all: Patient[]) => label(p) !== '' && all.some(x => x.id !== p.id && label(x) === label(p))
