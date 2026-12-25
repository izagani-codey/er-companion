import { gcs } from '../calc/gcs'
import { exams, panels, type ExamTemplate, type LabField } from '../templates/admission'
import type { Exam, Note, Patient, VitalSet } from '../types'
import { bpFits, checkMeasure, checkNumber, checkVital, otherUnit, vitalsText, type VitalKey } from './vitals'

export interface Line { text: string; missing?: true }
export interface Gap { section: string; message: string }

const two = (n: number) => String(n).padStart(2, '0')
export const clock = (at: number) => { const d = new Date(at); return `${two(d.getHours())}:${two(d.getMinutes())}` }
const date = (at: number) => { const d = new Date(at); return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}` }

const linesOf = (typed: string) => typed.split(/\r?\n/).map(l => l.trim()).filter(Boolean)

const shownExams = (note: Note) => exams.filter(e => !e.addOn || note.addOns.includes(e.id))

/** The filled-in boxes of an examination, one line for each part, then the free text. */
function findings(e: ExamTemplate, exam: Exam): { parts: string[]; free: string } {
  const parts = (e.parts ?? []).flatMap(part => {
    const filled = part.boxes.filter(b => exam.parts[b.id]?.trim()).map(b => `${b.name} ${exam.parts[b.id]!.trim()}`.trim())
    return filled.length ? [`${part.label}: ${filled.join(', ')}`] : []
  })
  return { parts, free: exam.state === 'normal' ? exam.normal : exam.abnormal }
}
const undescribed = (e: ExamTemplate, exam: Exam | undefined) => {
  if (exam?.state !== 'abnormal') return false
  const { parts, free } = findings(e, exam)
  return !parts.length && !free.trim()
}

export const checkLab = (f: LabField, typed: string) => (f.limits ? checkNumber(typed, f.limits) : typed.trim() ? 'ok' : 'blank')

/** The one place a note becomes text. The preview shows these lines and Copy joins the same lines. */
export function renderNote(p: Patient): Line[] {
  const note = p.note
  const out: Line[] = []
  const add = (label: string, typed: string, indent = '') => {
    const [first, ...rest] = linesOf(typed)
    if (first === undefined) return
    out.push({ text: `${indent}${label}: ${first}` }, ...rest.map(l => ({ text: `${indent}   ${l}` })))
  }

  out.push({ text: `ADMISSION  ${p.bedLabel.trim() ? `${p.bedLabel.trim()}  ` : ''}${date(note.createdAt)} ${clock(note.createdAt)}` })
  const received = [note.receivedIn.trim() && `in ${note.receivedIn.trim()}`, note.receivedBy.trim() && `by ${note.receivedBy.trim()}`].filter(Boolean)
  if (received.length) out.push({ text: `Received ${received.join(' ')}` })
  const age = p.age.trim()
  const who = /^\d+$/.test(age) ? age + p.sex : `${age} ${p.sex}`.trim()
  if (who) out.push({ text: who })
  if (p.allergies.trim()) add('Allergies', p.allergies)
  else out.push({ text: 'Allergies: NOT RECORDED', missing: true })
  add('K/C/O', p.knownCase)
  add('C/O', note.complaint)
  for (const l of linesOf(note.history)) out.push({ text: `- ${l}` })
  add(p.vitals.takenAt === undefined ? 'Vitals' : `Vitals ${clock(p.vitals.takenAt)}`, vitalsText(p.vitals))

  out.push({ text: 'O/E:' })
  const untouched: string[] = []
  for (const e of shownExams(note)) {
    const exam = note.exams[e.id]
    if (!exam || exam.state === 'not_examined') { untouched.push(e.inList); continue }
    if (undescribed(e, exam)) { out.push({ text: `   ${e.label}: ABNORMAL, NOT DESCRIBED`, missing: true }); continue }
    const { parts, free } = findings(e, exam)
    if (parts.length) out.push({ text: `   ${e.label}:` }, ...[...parts, ...linesOf(free)].map(l => ({ text: `      ${l}` })))
    else add(e.label, free.trim() || 'normal', '   ')
  }
  const score = gcs(note.gcs)
  if (score) out.push({ text: `   GCS: ${score.text}` })
  if (untouched.length) out.push({ text: `   Not examined: ${untouched.join(', ')}` })

  add('POCUS/FAST', note.pocus)
  add('ECG interpretation', note.ecg)

  const labs = panels.flatMap(({ label, fields }) => {
    const filled = fields.filter(f => checkLab(f, p.labs[f.id] ?? '') === 'ok').map(f => {
      const unit = f.unit ? (f.unit === '%' ? '%' : ` ${f.unit}`) : ''
      return `${f.name} ${p.labs[f.id]!.trim()}${unit}`
    })
    return filled.length ? [`${label}: ${filled.join(', ')}`] : []
  })
  const others = p.results.filter(r => r.value.trim()).map(r => `${r.test} ${r.value.trim()}`).join(', ')
  if (others) labs.push(others)
  if (labs.length) out.push({ text: 'Labs:' }, ...labs.map(l => ({ text: `   ${l}` })))
  add('Pending', p.results.filter(r => !r.value.trim()).map(r => r.test).join(', '))

  add('Imp', p.problem)
  add('Advice', note.advice)
  linesOf(note.plan).forEach((l, i) => out.push({ text: `${i ? '  ' : 'P:'} ${i + 1}. ${l}` }))
  if (p.nextReviewAt !== undefined) out.push({ text: `Next review: ${clock(p.nextReviewAt)}` })
  return out
}

export const toText = (lines: Line[]) => lines.map(l => l.text).join('\n')

const vitalNames: [VitalKey, string][] = [['sbp', 'Upper BP'], ['dbp', 'Lower BP'], ['pulse', 'Pulse'], ['rr', 'Resp rate'], ['spo2', 'SpO₂']]

function bpGap(v: VitalSet): string | undefined {
  const [s, d] = [checkVital('sbp', v.sbp), checkVital('dbp', v.dbp)]
  if ((s === 'blank') !== (d === 'blank')) return 'BP needs both numbers'
  if (s === 'ok' && d === 'ok' && !bpFits(v)) return `BP ${v.sbp}/${v.dbp} is not possible`
}

export function findGaps(p: Patient): Gap[] {
  const { note, vitals: v } = p
  const gaps: Gap[] = []
  const add = (section: string, message: string | false | undefined) => { if (message) gaps.push({ section, message }) }
  add('patient', !p.bedLabel.trim() && 'No bed label')
  add('patient', !p.allergies.trim() && 'Allergies not recorded')
  add('vitals', bpGap(v))
  for (const [key, name] of vitalNames) add('vitals', checkVital(key, v[key]) === 'impossible' && `${name} ${v[key].trim()} is not possible`)
  add('vitals', v.oxygen === 'oxygen' && checkVital('litres', v.litres) !== 'ok' && 'How many litres of oxygen?')
  add('vitals', checkMeasure(v.temp) === 'impossible' && `Temperature ${v.temp.typed.trim()} ${v.temp.unit} is not possible`)
  if (checkMeasure(v.grbs) === 'impossible') {
    const other = otherUnit(v.grbs.unit)
    add('vitals', `GRBS ${v.grbs.typed.trim()} ${v.grbs.unit} is not possible${checkMeasure({ ...v.grbs, unit: other }) === 'ok' ? `. Did you mean ${other}?` : ''}`)
  }
  for (const e of shownExams(note)) add('exam', undescribed(e, note.exams[e.id]) && `${e.label} is abnormal but not described`)
  add('exam', Object.values(note.gcs).some(x => x !== undefined) && !gcs(note.gcs) && 'GCS is incomplete')
  for (const f of panels.flatMap(x => x.fields)) add('labs', checkLab(f, p.labs[f.id] ?? '') === 'impossible' && `${f.name} ${p.labs[f.id]!.trim()} is not possible`)

  // Cannot spot a name. The form says so.
  const everything = `${toText(renderNote(p))}\n${p.todos.map(t => t.text).join('\n')}`
  for (const id of new Set(everything.match(/\bA\d{6}\b/gi))) add('patient', `${id} looks like an ID card number`)
  for (const phone of new Set(everything.match(/(?<![\w.])\d{7}(?![\w.]*\d)/g))) add('patient', `${phone} looks like a phone number`)
  return gaps
}
