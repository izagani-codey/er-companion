import { blankNote, blankPatient, blankVitals, HOURS_48 } from './templates/admission'
import type { Note, Patient } from './types'

export const edited = (p: Patient, now: number): Patient => ({ ...p, expiresAt: Math.max(p.expiresAt, now + HOURS_48) })
export const keepLonger = (p: Patient): Patient => ({ ...p, expiresAt: p.expiresAt + HOURS_48 })
export const expired = (p: Patient, now: number) => now >= p.expiresAt

/** The newest note decides when the patient is next reviewed. */
export const reviewAt = (p: Patient) => p.notes[p.notes.length - 1]!.nextReviewAt
export const sortForBoard = (list: Patient[]) => [...list].sort((a, b) => (reviewAt(a) ?? Infinity) - (reviewAt(b) ?? Infinity) || a.notes[0]!.createdAt - b.notes[0]!.createdAt)

/** Tests asked for in the note go with it. A result typed in it for an older test goes back to pending. */
export const removeNote = (p: Patient, id: string): Patient => ({
  ...p,
  notes: p.notes.filter(n => n.id !== id),
  results: p.results.filter(r => r.askedIn !== id).map(r => (r.valueIn === id ? { ...r, value: '', valueIn: undefined } : r)),
})

/** Opens a patient saved by an older version. Version 0.2.0 had one note, and kept some of its fields on the patient. */
export function upgrade(saved: any): Patient {
  const { note: only, vitals, labs, problem, nextReviewAt, ...patient } = saved
  const notes: Note[] = (saved.notes ?? [{ ...only, type: 'admission', vitals, labs, diagnosis: problem, nextReviewAt }])
    .map((n: Note) => ({ ...blankNote(n.type, n.createdAt), ...n, vitals: { ...blankVitals, ...n.vitals } }))
  const first = notes[0]!
  return {
    ...blankPatient(first.createdAt), ...patient, notes,
    results: saved.results.map((r: any) => ({ askedIn: first.id, followUp: '', valueIn: r.value.trim() ? first.id : undefined, ...r })),
    todos: saved.todos.map((t: any) => ({ followUp: '', ...t })),
  }
}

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
