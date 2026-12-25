import { blankNote } from '../templates/admission'
import type { CarriedField, Note, Patient } from '../types'
import { clock, linesOf, when, who } from './renderNote'

/**
 * Starts the next note from the ones before it. Everything copied is listed in `carried` until somebody checks it.
 * Examinations, GCS and vital signs are never copied: a new note starts with nothing examined.
 */
export function carryForward(p: Patient, type: 'reassessment' | 'discharge', now: number): Note {
  const admission = p.notes[0]!
  const diagnosis = p.notes.findLast(n => n.diagnosis.trim())?.diagnosis ?? ''
  const copied: Partial<Record<CarriedField, string>> = { diagnosis }

  if (type === 'reassessment') {
    const complaint = linesOf(admission.complaint)[0]
    const known = linesOf(p.knownCase).join(', ')
    copied.summary = [who(p), known && `K/C/O ${known}`, `admitted ${when(admission.createdAt, now)}${complaint ? ` with ${complaint}` : ''}`].filter(Boolean).join(', ')
  } else {
    copied.complaint = admission.complaint
    copied.history = p.notes.flatMap(n => linesOf(n.history).map(l => (n === admission ? l : `${clock(n.createdAt)}: ${l}`))).join('\n')
    copied.treatment = [...new Set(p.notes.flatMap(n => linesOf(n.advice)))].join('\n')
  }

  const order: CarriedField[] = ['summary', 'complaint', 'history', 'treatment', 'diagnosis']
  return { ...blankNote(type, now), ...copied, carried: order.filter(f => copied[f]?.trim()) }
}
