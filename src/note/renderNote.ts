import { gcs } from '../calc/gcs'
import { exams } from '../templates/admission'
import type { Note, Patient, VitalSet } from '../types'
import { bpFits, checkVital, vitalsText, type VitalKey } from './vitals'

export interface Line { text: string; missing?: true }
export interface Gap { section: string; message: string }

const two = (n: number) => String(n).padStart(2, '0')
export const clock = (at: number) => { const d = new Date(at); return `${two(d.getHours())}:${two(d.getMinutes())}` }
const date = (at: number) => { const d = new Date(at); return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}` }

const linesOf = (typed: string) => typed.split(/\r?\n/).map(l => l.trim()).filter(Boolean)

const shownExams = (note: Note) => exams.filter(e => !e.addOn || note.addOns.includes(e.id))
const stateOf = (note: Note, id: string) => note.exams[id]?.state ?? 'not_examined'

/** The one place a note becomes text. The preview shows these lines and Copy joins the same lines. */
export function renderNote(p: Patient, note: Note): Line[] {
  const out: Line[] = []
  const add = (label: string, typed: string, indent = '') => {
    const [first, ...rest] = linesOf(typed)
    if (first === undefined) return
    out.push({ text: `${indent}${label}: ${first}` }, ...rest.map(l => ({ text: `${indent}   ${l}` })))
  }

  out.push({ text: `ADMISSION  ${p.bedLabel.trim() ? `${p.bedLabel.trim()}  ` : ''}${date(note.createdAt)} ${clock(note.createdAt)}` })
  const age = p.age.trim()
  const who = /^\d+$/.test(age) ? age + p.sex : `${age} ${p.sex}`.trim()
  if (who) out.push({ text: who })
  if (p.allergies.trim()) add('Allergies', p.allergies)
  else out.push({ text: 'Allergies: NOT RECORDED', missing: true })
  add('Background', p.background)
  add('PC', note.complaint)
  add('HPC', note.history)
  add(p.vitals.takenAt === undefined ? 'Obs' : `Obs ${clock(p.vitals.takenAt)}`, vitalsText(p.vitals))

  out.push({ text: 'O/E:' })
  for (const e of shownExams(note)) {
    const exam = note.exams[e.id]
    if (exam?.state === 'normal') add(e.label, exam.normal.trim() || 'normal', '   ')
    if (exam?.state === 'abnormal') {
      if (exam.abnormal.trim()) add(e.label, exam.abnormal, '   ')
      else out.push({ text: `   ${e.label}: ABNORMAL, NOT DESCRIBED`, missing: true })
    }
  }
  const score = gcs(note.gcs)
  if (score) out.push({ text: `   GCS: ${score.text}` })
  const untouched = shownExams(note).filter(e => stateOf(note, e.id) === 'not_examined')
  if (untouched.length) out.push({ text: `   Not examined: ${untouched.map(e => e.inList).join(', ')}` })

  add('Results', p.results.filter(r => r.value.trim()).map(r => `${r.test} ${r.value.trim()}`).join(', '))
  add('Pending', p.results.filter(r => !r.value.trim()).map(r => r.test).join(', '))
  add('Imp', p.problem)
  add('Treatment given', p.treatments.map(t => `${clock(t.at)} ${t.text}`).join('\n'))
  linesOf(note.plan).forEach((l, i) => out.push({ text: `${i ? '  ' : 'P:'} ${i + 1}. ${l}` }))
  if (p.nextReviewAt !== undefined) out.push({ text: `Next review: ${clock(p.nextReviewAt)}` })
  return out
}

export const toText = (lines: Line[]) => lines.map(l => l.text).join('\n')

const vitalNames: [VitalKey, string][] = [['sbp', 'Upper BP'], ['dbp', 'Lower BP'], ['pulse', 'Pulse'], ['rr', 'Resp rate'], ['spo2', 'SpO₂'], ['temp', 'Temperature']]

function bpGap(v: VitalSet): string | undefined {
  const [s, d] = [checkVital('sbp', v.sbp), checkVital('dbp', v.dbp)]
  if ((s === 'blank') !== (d === 'blank')) return 'BP needs both numbers'
  if (s === 'ok' && d === 'ok' && !bpFits(v)) return `BP ${v.sbp}/${v.dbp} is not possible`
}

export function findGaps(p: Patient, note: Note): Gap[] {
  const gaps: Gap[] = []
  const add = (section: string, message: string | false | undefined) => { if (message) gaps.push({ section, message }) }
  add('patient', !p.bedLabel.trim() && 'No bed label')
  add('patient', !p.allergies.trim() && 'Allergies not recorded')
  add('vitals', bpGap(p.vitals))
  for (const [key, name] of vitalNames) add('vitals', checkVital(key, p.vitals[key]) === 'impossible' && `${name} ${p.vitals[key].trim()} is not possible`)
  for (const e of shownExams(note)) {
    const exam = note.exams[e.id]
    add('exam', exam?.state === 'abnormal' && !exam.abnormal.trim() && `${e.label} is abnormal but not described`)
  }
  add('exam', Object.values(note.gcs).some(v => v !== undefined) && !gcs(note.gcs) && 'GCS is incomplete')
  return gaps
}
