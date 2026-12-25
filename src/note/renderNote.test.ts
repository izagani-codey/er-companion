import { expect, test } from 'vitest'
import { blankNote, blankPatient, exams } from '../templates/admission'
import type { Note, Patient } from '../types'
import { findGaps, renderNote, toText } from './renderNote'

const at = (h: number, m: number) => new Date(2026, 11, 25, h, m).getTime()
const patient = (p: Partial<Patient> = {}): Patient => ({ ...blankPatient(), bedLabel: 'Bed 4', allergies: 'NKDA', ...p })
const note = (n: Partial<Note> = {}): Note => ({ ...blankNote(at(18, 40)), ...n })
const text = (p: Patient, n: Note) => toText(renderNote(p, n))
const gaps = (p: Patient, n: Note) => findGaps(p, n).map(g => g.message)

test('prints a complete admission as plain text', () => {
  const p = patient({
    age: '24', sex: 'F', background: 'nil', problem: '?Appendicitis',
    vitals: { takenAt: at(18, 45), sbp: '112', dbp: '70', pulse: '104', rr: '18', spo2: '98', oxygen: 'air', temp: '37.9', mind: 'A' },
    results: [{ id: '1', test: 'urine dip', value: 'clear' }, { id: '2', test: 'WBC', value: '' }, { id: '3', test: 'ultrasound', value: '' }],
    treatments: [{ id: '1', at: at(18, 55), text: 'IV fluids' }],
    nextReviewAt: at(21, 40),
  })
  const n = note({
    complaint: 'Vomiting and RIF pain, 1 day', history: 'Central pain, moved to RIF.', plan: 'Surgical review\n\nNBM, IV fluids',
    exams: { abdomen: { state: 'abnormal', normal: '', abnormal: 'RIF tenderness, no guarding' }, cvs: { state: 'normal', normal: 'Heart sounds normal', abnormal: '' } },
    gcs: { eyes: 4, verbal: 5, motor: 6 },
  })
  expect(text(p, n)).toBe(`ADMISSION  Bed 4  25/12/2026 18:40
24F
Allergies: NKDA
Background: nil
PC: Vomiting and RIF pain, 1 day
HPC: Central pain, moved to RIF.
Obs 18:45: BP 112/70, HR 104, RR 18, SpO2 98% air, T 37.9, Alert
O/E:
   CVS: Heart sounds normal
   Abdomen: RIF tenderness, no guarding
   GCS: 15 (E4 V5 M6)
   Not examined: respiratory, neurological, skin
Results: urine dip clear
Pending: WBC, ultrasound
Imp: ?Appendicitis
Treatment given: 18:55 IV fluids
P: 1. Surgical review
   2. NBM, IV fluids
Next review: 21:40`)
  expect(findGaps(p, n)).toEqual([])
})

test('an untouched examination prints as not examined and never as normal', () => {
  const out = text(patient(), note())
  expect(out).toContain('Not examined: CVS, respiratory, abdomen, neurological, skin')
  for (const e of exams) expect(out).not.toContain(e.normal)
})

test('missing allergies print NOT RECORDED, are marked, and are listed as a gap', () => {
  for (const allergies of ['', '   ']) {
    const lines = renderNote(patient({ allergies }), note())
    expect(lines.find(l => l.text === 'Allergies: NOT RECORDED')?.missing).toBe(true)
    expect(gaps(patient({ allergies }), note())).toContain('Allergies not recorded')
  }
})

test('after changing Normal to Abnormal, only the abnormal text prints', () => {
  const out = text(patient(), note({ exams: { cvs: { state: 'abnormal', normal: 'Heart sounds normal', abnormal: 'Systolic murmur' } } }))
  expect(out).toContain('CVS: Systolic murmur')
  expect(out).not.toContain('Heart sounds normal')
})

test('Abnormal with nothing written says so instead of disappearing', () => {
  const n = note({ exams: { cvs: { state: 'abnormal', normal: '', abnormal: ' ' } } })
  expect(text(patient(), n)).toContain('CVS: ABNORMAL, NOT DESCRIBED')
  expect(gaps(patient(), n)).toContain('CVS is abnormal but not described')
})

test('Normal with its sentence cleared still prints the choice', () => {
  expect(text(patient(), note({ exams: { cvs: { state: 'normal', normal: '', abnormal: '' } } }))).toContain('CVS: normal')
})

test('an extra examination appears only once it is added', () => {
  const trauma = { trauma: { state: 'abnormal' as const, normal: '', abnormal: 'Pelvis tender' } }
  expect(text(patient(), note({ exams: trauma }))).not.toContain('Pelvis tender')
  expect(text(patient(), note({ exams: trauma, addOns: ['trauma'] }))).toContain('Trauma: Pelvis tender')
  expect(text(patient(), note({ addOns: ['trauma'] }))).toMatch(/Not examined: .*trauma/)
})

test('text with several lines keeps its line breaks, indented under its heading', () => {
  expect(text(patient(), note({ history: 'Pain at noon.\r\nVomited twice.\n' }))).toContain('HPC: Pain at noon.\n   Vomited twice.\n')
})

test('blank fields leave no empty headings behind', () => {
  expect(text(patient(), note())).toBe(`ADMISSION  Bed 4  25/12/2026 18:40
Allergies: NKDA
O/E:
   Not examined: CVS, respiratory, abdomen, neurological, skin`)
})

test('an age that is not in years keeps its unit', () => {
  expect(text(patient({ age: '8 months', sex: 'M' }), note())).toContain('\n8 months M\n')
})

test('lists a missing bed label, impossible vital signs and an unfinished GCS', () => {
  const p = patient({ bedLabel: '', vitals: { ...blankPatient().vitals, takenAt: at(18, 45), pulse: '1180', sbp: '112' } })
  expect(gaps(p, note({ gcs: { eyes: 4 } }))).toEqual([
    'No bed label', 'BP needs both numbers', 'Pulse 1180 is not possible', 'GCS is incomplete',
  ])
  expect(text(p, note({ gcs: { eyes: 4 } }))).not.toMatch(/1180|GCS|Obs/)
})
