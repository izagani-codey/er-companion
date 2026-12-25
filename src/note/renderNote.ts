import { gcs } from '../calc/gcs'
import { exams, panels, type ExamTemplate, type LabField } from '../templates/admission'
import type { CarriedField, Exam, Note, Patient, Result, VitalSet } from '../types'
import { scoreText, trendText } from './score'
import { bpFits, checkMeasure, checkNumber, checkVital, clock, otherUnit, vitalsText, type VitalKey } from './vitals'

export interface Line { text: string; missing?: true; carried?: true }
export interface Gap { section: string; message: string; looseEnd?: true }

const two = (n: number) => String(n).padStart(2, '0')
const day = (at: number) => { const d = new Date(at); return `${two(d.getDate())}/${two(d.getMonth() + 1)}` }
const date = (at: number) => `${day(at)}/${new Date(at).getFullYear()}`
/** The time, with the day in front when it is not the same day as `reference`. */
export const when = (at: number, reference: number) => (date(at) === date(reference) ? clock(at) : `${day(at)} ${clock(at)}`)

export const linesOf = (typed: string) => typed.split(/\r?\n/).map(l => l.trim()).filter(Boolean)

export const shownExams = (note: Note) => exams.filter(e => !e.addOn || note.addOns.includes(e.id))

/** The filled-in boxes of an examination, one line for each part, then the free text. */
export function findings(e: ExamTemplate, exam: Exam): { parts: string[]; free: string } {
  const boxes = e.partsOnlyAbnormal && exam.state === 'normal' ? [] : e.parts ?? []
  const parts = boxes.flatMap(part => {
    const typed = (id: string) => exam.parts[id]?.trim() ?? ''
    const filled = part.boxes.filter(b => typed(b.id)).map(b => `${b.name} ${typed(b.id)}`.trim())
    if (!filled.length) return []
    const same = part.sides && part.boxes.every(b => typed(b.id) === typed(part.boxes[0]!.id))
    return [`${part.label && `${part.label}: `}${same ? `${typed(part.boxes[0]!.id)} on both sides` : filled.join(', ')}`]
  })
  return { parts, free: exam.state === 'normal' ? exam.normal : exam.abnormal }
}
const undescribed = (e: ExamTemplate, exam: Exam | undefined) => {
  if (exam?.state !== 'abnormal') return false
  const { parts, free } = findings(e, exam)
  return !parts.length && !free.trim()
}

export const checkLab = (f: LabField, typed: string) => (f.limits ? checkNumber(typed, f.limits) : typed.trim() ? 'ok' : 'blank')

export const who = (p: Patient) => { const age = p.age.trim(); return [/^\d+$/.test(age) ? age + p.sex : `${age} ${p.sex}`.trim(), p.pregnant && 'pregnant'].filter(Boolean).join(', ') }

const place = (p: Patient, noteId: string | undefined) => p.notes.findIndex(n => n.id === noteId)
const answered = (r: Result) => r.value.trim() !== ''
/** Tests asked for by the time of this note that had no result yet when it was written. */
export const pendingIn = (p: Patient, note: Note) => p.results.filter(r => place(p, r.askedIn) <= place(p, note.id) && !(answered(r) && place(p, r.valueIn) <= place(p, note.id)))
/** Tests to show in this note's form: everything asked for so far, except what an earlier note already answered. */
export const testsFor = (p: Patient, note: Note) => p.results.filter(r => place(p, r.askedIn) <= place(p, note.id) && !(answered(r) && place(p, r.valueIn) < place(p, note.id)))
/** Tests whose result was typed in this note. */
const answeredIn = (p: Patient, note: Note) => p.results.filter(r => answered(r) && r.valueIn === note.id)
/** The newest vital signs from before this note. */
export const vitalsBefore = (p: Patient, note: Note) => p.notes.slice(0, place(p, note.id)).reverse().find(n => vitalsText(n.vitals))?.vitals

const panelLines = (note: Note, time = '') => panels.flatMap(({ id, label, venous, fields }) => {
  const vein = venous !== undefined && note.labs.gas === venous
  const name = vein ? venous : label
  const filled = fields.filter(f => checkLab(f, note.labs[f.id] ?? '') === 'ok').map(f => `${(vein && f.venous) || f.name} ${note.labs[f.id]!.trim()}${f.unit ? (f.unit === '%' ? '%' : ` ${f.unit}`) : ''}`)
  const [meaning, ...more] = linesOf(note.labs[`${id}-text`] ?? '')
  return [...(filled.length ? [`${name}${time}: ${filled.join(', ')}`] : []), ...(meaning ? [`${name} interpretation${time}: ${meaning}`, ...more.map(l => `   ${l}`)] : [])]
})
const resultList = (results: Result[]) => (results.length ? [results.map(r => `${r.test} ${r.value.trim()}`).join(', ')] : [])

/** The one place a note becomes text. The preview shows these lines and Copy joins the same lines. */
export function renderNote(p: Patient, note: Note): Line[] {
  const out: Line[] = []
  const push = (lines: string[], more: Partial<Line> = {}) => out.push(...lines.map(text => ({ text, ...more })))
  const from = (field: CarriedField): Partial<Line> => (note.carried.includes(field) ? { carried: true } : {})
  const add = (label: string, typed: string, more?: Partial<Line>, indent = '') => {
    const [first, ...rest] = linesOf(typed)
    if (first !== undefined) push([`${indent}${label}: ${first}`, ...rest.map(l => `${indent}   ${l}`)], more)
  }
  const block = (label: string, lines: string[], indent = '') => { if (lines.length) push([`${indent}${label}:`, ...lines.map(l => `${indent}   ${l}`)]) }

  const allergies = () => (p.allergies.trim() ? add('Allergies', p.allergies) : push(['Allergies: NOT RECORDED'], { missing: true }))
  const complaintAndHistory = () => { add('C/O', note.complaint, from('complaint')); push(linesOf(note.history).map(l => `- ${l}`), from('history')) }
  const vitalsLine = (v: VitalSet, label = 'Vitals') => { const t = vitalsText(v); return t && `${label}${v.takenAt === undefined ? '' : ` ${when(v.takenAt, note.createdAt)}`}: ${[t, scoreText(p, v)].filter(Boolean).join(', ')}` }
  const examination = () => {
    const untouched: string[] = []
    for (const e of shownExams(note)) {
      const exam = note.exams[e.id]
      if (!exam || exam.state === 'not_examined') { untouched.push(e.inList); continue }
      if (undescribed(e, exam)) { push([`   ${e.label}: ABNORMAL, NOT DESCRIBED`], { missing: true }); continue }
      const { parts, free } = findings(e, exam)
      if (e.partsOnlyAbnormal) add(e.label, [...parts, ...linesOf(free)].join('. ') || 'normal', undefined, '   ')
      else if (parts.length) push([`   ${e.label}:`, ...[...parts, ...linesOf(free)].map(l => `      ${l}`)])
      else add(e.label, free.trim() || 'normal', undefined, '   ')
    }
    const score = gcs(note.gcs)
    if (score) push([`   GCS: ${score.text}`])
    if (untouched.length) push([`   Not examined: ${untouched.join(', ')}`])
  }
  const plan = () => push(linesOf(note.plan).map((l, i) => `${i ? '  ' : 'P:'} ${i + 1}. ${l}`))
  const nextReview = () => { if (note.nextReviewAt !== undefined) push([`Next review: ${clock(note.nextReviewAt)}`]) }
  const ownTests = (labsLabel: string, indent = '') => {
    add('POCUS/FAST', note.pocus, undefined, indent)
    add('ECG interpretation', note.ecg, undefined, indent)
    block(labsLabel, [...panelLines(note), ...resultList(answeredIn(p, note))], indent)
    add('Pending', pendingIn(p, note).map(r => r.test).join(', '), undefined, indent)
  }

  push([`${note.type.toUpperCase()}  ${p.bedLabel.trim() ? `${p.bedLabel.trim()}  ` : ''}${date(note.createdAt)} ${clock(note.createdAt)}`])

  if (note.type === 'admission') {
    if (note.receivedIn.trim()) push([`Received in ${note.receivedIn.trim()}`])
    if (note.receivedBy.trim()) push([`By ${note.receivedBy.trim()}`])
    if (who(p)) push([who(p)])
    allergies()
    add('K/C/O', p.knownCase)
    complaintAndHistory()
    push([vitalsLine(note.vitals)].filter(Boolean))
    push(['O/E:'])
    examination()
    ownTests('Labs')
    add('Imp', note.diagnosis)
    add('Advice', note.advice)
    plan()
    nextReview()
  }

  // Follows the user's own reassessment template (25 Dec 2026).
  if (note.type === 'reassessment') {
    add('Reason', note.reason)
    if (p.notes[0]!.type !== 'admission') { // no admission here for the background line to sum up
      if (who(p)) push([who(p)])
      add('K/C/O', p.knownCase)
    }
    add('Background', note.summary, from('summary'))
    allergies()
    add('New complaints', note.complaint)
    add('S', note.history)
    push([`O: ${vitalsLine(note.vitals)}`.trim()])
    const before = vitalsBefore(p, note)
    const trend = before && trendText(p, before, note.vitals)
    if (trend) push([`   Trend since ${before.takenAt === undefined ? 'last time' : when(before.takenAt, note.createdAt)}: ${trend}`])
    examination()
    add('What has changed', note.examChange, undefined, '   ')
    add('Fluid balance', note.fluid, undefined, '   ')
    ownTests('New results', '   ')
    add('A', [note.progress, note.diagnosis.trim()].filter(Boolean).join('. '), from('diagnosis'))
    add('Advice', note.advice)
    plan()
    nextReview()
    add('Earlier if', note.earlierIf)
  }

  if (note.type === 'discharge') {
    if (who(p)) push([who(p)])
    allergies()
    add('K/C/O', p.knownCase)
    complaintAndHistory()
    const time = (n: Note) => ` ${when(n.createdAt, note.createdAt)}`
    const notes = p.notes.slice(0, place(p, note.id) + 1)
    for (const n of notes) add(`POCUS/FAST${time(n)}`, n.pocus)
    for (const n of notes) add(`ECG interpretation${time(n)}`, n.ecg)
    block('Labs', [...notes.flatMap(n => panelLines(n, time(n))), ...resultList(notes.flatMap(n => answeredIn(p, n)))])
    add('Treatment given', note.treatment, from('treatment'))
    const before = vitalsBefore(p, note)
    push([vitalsLine(note.vitals) || (before ? vitalsLine(before, 'Last vitals') : '')].filter(Boolean))
    push(['O/E:'])
    examination()
    add('Final diagnosis', note.diagnosis, from('diagnosis'))
    pendingIn(p, note).forEach((r, i) => {
      const plan = r.followUp.trim()
      push([`${i ? '  ' : 'Pending:'} ${r.test}, ${plan || 'NO FOLLOW-UP SET'}`], plan ? {} : { missing: true })
    })
    p.todos.filter(t => !t.done && t.followUp.trim()).forEach((t, i) => push([`${i ? '  ' : 'Still to do:'} ${t.text}, ${t.followUp.trim()}`]))
    add('Advice', note.advice)
    add('Follow-up', note.followUp)
  }
  return out
}

export const toText = (lines: Line[]) => lines.map(l => l.text).join('\n')

const vitalNames: [VitalKey, string][] = [['sbp', 'Upper BP'], ['dbp', 'Lower BP'], ['pulse', 'Pulse'], ['rr', 'Resp rate'], ['spo2', 'SpO₂']]

function bpGap(v: VitalSet): string | undefined {
  const [s, d] = [checkVital('sbp', v.sbp), checkVital('dbp', v.dbp)]
  if ((s === 'blank') !== (d === 'blank')) return 'BP needs both numbers'
  if (s === 'ok' && d === 'ok' && !bpFits(v)) return `BP ${v.sbp}/${v.dbp} is not possible`
}

export function findGaps(p: Patient, note: Note): Gap[] {
  const v = note.vitals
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
  for (const f of panels.flatMap(x => x.fields)) add('labs', checkLab(f, note.labs[f.id] ?? '') === 'impossible' && `${f.name} ${note.labs[f.id]!.trim()} is not possible`)

  if (note.type === 'discharge') {
    const end = (message: string) => gaps.push({ section: 'ends', message, looseEnd: true })
    for (const r of pendingIn(p, note)) if (!r.followUp.trim()) end(`${r.test} is pending with no follow-up`)
    for (const t of p.todos) if (!t.done && !t.followUp.trim()) end(`To-do still open: ${t.text}`)
  }

  // Cannot spot a name. The form says so.
  const everything = `${toText(renderNote(p, note))}\n${p.todos.map(t => t.text).join('\n')}`
  for (const id of new Set(everything.match(/\bA\d{6}\b/gi))) add('patient', `${id} looks like an ID card number`)
  for (const phone of new Set(everything.match(/(?<![\w.])\d{7}(?![\w.]*\d)/g))) add('patient', `${phone} looks like a phone number`)
  return gaps
}
