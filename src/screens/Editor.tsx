import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { gcs } from '../calc/gcs'
import { checkLab, clock, findGaps, renderNote, toText } from '../note/renderNote'
import { atTime, checkMeasure, checkVital, inOtherUnit, otherUnit, switchUnit, typeTemp, type VitalKey } from '../note/vitals'
import { sameLabel } from '../patients'
import { exams, panels, type ExamTemplate, type LabField } from '../templates/admission'
import type { Exam, ExamState, Gcs, GcsScore, Measure, Note, Patient, Status, SugarUnit, TempUnit, VitalSet } from '../types'
import { statuses, Todos } from './Board'
import { AddBox, Choice, Field } from './fields'

const sections = [
  ['patient', 'Patient'], ['complaint', 'C/O'], ['history', 'History'], ['vitals', 'Vitals'], ['exam', 'O/E'], ['tests', 'POCUS, ECG'],
  ['labs', 'Labs'], ['problem', 'Diagnosis'], ['advice', 'Advice'], ['plan', 'Plan'], ['review', 'Review, to-dos'],
] as const
type SectionId = (typeof sections)[number][0]

const examStates = [['not_examined', 'Not examined'], ['normal', 'Normal'], ['abnormal', 'Abnormal']] as const
const vitalFields: [VitalKey, string][] = [['sbp', 'BP upper'], ['dbp', 'BP lower'], ['pulse', 'Pulse, bpm'], ['rr', 'Resp, /min'], ['spo2', 'SpO₂, %']]

function goTo(id: string) {
  const section = document.getElementById(id)
  section?.scrollIntoView({ block: 'start' })
  section?.querySelector<HTMLElement>('input, textarea, select')?.focus({ preventScroll: true })
}

interface EditorProps { patient: Patient; all: Patient[]; onChange: (f: (p: Patient) => Patient) => void }

export function Editor({ patient, all, onChange }: EditorProps) {
  const { note, vitals } = patient
  const [active, setActive] = useState<string>('patient')
  const [copyState, setCopyState] = useState<'idle' | 'done' | 'blocked'>('idle')
  const copyButton = useRef<HTMLButtonElement>(null)
  const paper = useRef<HTMLDivElement>(null)

  const changePatient = (patch: Partial<Patient>) => onChange(old => ({ ...old, ...patch }))
  const changeNote = (patch: Partial<Note>) => onChange(old => ({ ...old, note: { ...old.note, ...patch } }))
  const changeVitals = (patch: Partial<VitalSet>) => onChange(old => ({ ...old, vitals: { ...old.vitals, takenAt: old.vitals.takenAt ?? Date.now(), ...patch } }))

  const lines = renderNote(patient)
  const text = toText(lines)
  const gaps = findGaps(patient)
  if (sameLabel(patient, all)) gaps.unshift({ section: 'patient', message: `Another patient is also called ${patient.bedLabel.trim()}` })
  const copied = note.copied

  // A new patient starts in the bed label box.
  useEffect(() => { if (!patient.bedLabel) goTo('patient') }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault()
        copyButton.current?.focus() // leaving a box first adds whatever was still being typed in it
        setTimeout(() => copyButton.current?.click())
      }
      if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault()
        const now = sections.findIndex(([id]) => id === active)
        goTo(sections[Math.min(sections.length - 1, Math.max(0, now + (e.key === 'ArrowDown' ? 1 : -1)))]![0])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      changeNote({ copied: { text, at: Date.now() } })
      setCopyState('done')
      setTimeout(() => setCopyState('idle'), 2000)
    } catch {
      if (paper.current) getSelection()?.selectAllChildren(paper.current)
      setCopyState('blocked')
    }
  }

  const shown = exams.filter(e => !e.addOn || note.addOns.includes(e.id))
  const pending = patient.results.filter(r => !r.value.trim()).length
  const examined = shown.filter(e => (note.exams[e.id]?.state ?? 'not_examined') !== 'not_examined').length
  const done = (...typed: string[]): [string, 'done'?] => (typed.some(t => t.trim()) ? ['Done', 'done'] : [''])

  const status: Record<SectionId, [string, ('todo' | 'done')?]> = {
    patient: !patient.allergies.trim() ? ['Allergies?', 'todo'] : ['Done', 'done'],
    complaint: done(note.complaint),
    history: done(note.history),
    vitals: [vitals.takenAt === undefined ? '' : clock(vitals.takenAt)],
    exam: [`${examined} of ${shown.length}`],
    tests: done(note.pocus, note.ecg),
    labs: pending ? [`${pending} pending`, 'todo'] : done(...Object.values(patient.labs), ...patient.results.map(r => r.value)),
    problem: done(patient.problem),
    advice: done(note.advice),
    plan: done(note.plan),
    review: [patient.nextReviewAt === undefined ? '' : clock(patient.nextReviewAt)],
  }

  const section = (id: SectionId, aside: string, children: ReactNode) => (
    <section id={id} onFocus={() => setActive(id)} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{sections.find(s => s[0] === id)![1]} {aside && <small>{aside}</small>}</h2>
      {children}
    </section>
  )

  return (
    <div className="editor">
      <div className="who">
        <strong>{patient.bedLabel.trim() || 'New patient'}</strong>
        <span>{patient.age}{patient.sex}</span>
        <b>{patient.problem.trim() || note.complaint.split('\n')[0]}</b>
        <span className="end"><b>Admission</b> started {clock(note.createdAt)}</span>
      </div>

      <nav aria-label="Sections">
        {sections.map(([id, name]) => (
          <button key={id} type="button" aria-current={active === id || undefined} onClick={() => goTo(id)}>
            {name} <span className={status[id][1]}>{status[id][0]}</span>
          </button>
        ))}
        <p>Alt with Up or Down changes section. Alt with a number changes patient, and 0 is the board. Ctrl with Enter copies the note.</p>
      </nav>

      <main>
        {section('patient', '', <>
          <div className="row">
            <Field label="Bed label" hint="Bed 4" maxLength={12} value={patient.bedLabel} onChange={bedLabel => changePatient({ bedLabel })} />
            <Field label="Age" hint="24, or 8 months" value={patient.age} onChange={age => changePatient({ age })} />
            <div className="field">
              <label htmlFor="sex">Sex</label>
              <select id="sex" value={patient.sex} onChange={e => changePatient({ sex: e.target.value as Patient['sex'] })}>
                <option value="">Not set</option><option value="F">F</option><option value="M">M</option>
              </select>
            </div>
          </div>
          <p className="note">A bed or chair, never a name. The app cannot tell if you type a name.</p>
          <div className="pair">
            <Field label="Received in" value={note.receivedIn} onChange={receivedIn => changeNote({ receivedIn })} />
            <Field label="By" value={note.receivedBy} onChange={receivedBy => changeNote({ receivedBy })} />
          </div>
          <Field label="Allergies" hint="What, and what happened" value={patient.allergies} onChange={allergies => changePatient({ allergies })}
            after={<button type="button" onClick={() => changePatient({ allergies: 'NKDA' })}>NKDA</button>} />
          <Field label="K/C/O" rows={1} value={patient.knownCase} onChange={knownCase => changePatient({ knownCase })}
            after={<button type="button" onClick={() => changePatient({ knownCase: 'NKMI' })}>NKMI</button>} />
        </>)}

        {section('complaint', '', <Field label="C/O" rows={1} value={note.complaint} onChange={complaint => changeNote({ complaint })} />)}
        {section('history', '', <Field label="Each line starts with a dash in the note" rows={3} value={note.history} onChange={history => changeNote({ history })} />)}

        {section('vitals', '', <>
          <div className="vitals">
            {vitalFields.map(([key, name]) => (
              <div className="field" key={key}>
                <label htmlFor={key}>{name}</label>
                <input id={key} inputMode="decimal" autoComplete="off" value={vitals[key]} aria-invalid={checkVital(key, vitals[key]) === 'impossible'}
                  onChange={e => changeVitals({ [key]: e.target.value })} />
              </div>
            ))}
            <div className="field wide">
              <label htmlFor="oxygen">Breathing</label>
              <div className="with-after">
                <select id="oxygen" value={vitals.oxygen} onChange={e => changeVitals({ oxygen: e.target.value as VitalSet['oxygen'] })}>
                  <option value="">Not set</option><option value="intubated">Intubated</option><option value="room air">On room air</option><option value="oxygen">Oxygen</option>
                </select>
                {vitals.oxygen === 'oxygen' && <input aria-label="Litres of oxygen" placeholder="L" className="litres" inputMode="decimal" autoComplete="off" value={vitals.litres}
                  aria-invalid={checkVital('litres', vitals.litres) === 'impossible'} onChange={e => changeVitals({ litres: e.target.value })} />}
              </div>
            </div>
            <MeasureBox id="temp" label="Temp" units={['°C', '°F']} value={vitals.temp} onType={t => changeVitals({ temp: typeTemp(vitals.temp, t) })} onSwitch={() => changeVitals({ temp: switchUnit<TempUnit>(vitals.temp) })} />
            <MeasureBox id="grbs" label="GRBS" units={['mg/dL', 'mmol/L']} value={vitals.grbs} onType={typed => changeVitals({ grbs: { ...vitals.grbs, typed, was: '' } })} onSwitch={() => changeVitals({ grbs: switchUnit<SugarUnit>(vitals.grbs) })} />
            <div className="field mind"><Field label="Mind" value={vitals.mind} onChange={mind => changeVitals({ mind })} /></div>
            <Time label="Taken at" value={vitals.takenAt} onChange={takenAt => changePatient({ vitals: { ...vitals, takenAt } })} />
          </div>
          <div role="alert">{gaps.filter(g => g.section === 'vitals' && g.message.includes('not possible')).map(g => <p className="error" key={g.message}>{g.message.replace(/\.$/, '')}{g.message.endsWith('?') ? '' : '.'} It is left out of the note.</p>)}</div>
        </>)}

        {section('exam', 'Nothing counts as normal until you say so', <>
          {shown.map(e => (
            <ExamRow key={e.id} template={e} exam={note.exams[e.id]} score={note.gcs} onScore={g => changeNote({ gcs: g })}
              onChange={exam => changeNote({ exams: { ...note.exams, [e.id]: exam } })} />
          ))}
          <div className="add-ons">
            <span>Add an examination:</span>
            {exams.filter(e => e.addOn).map(e => {
              const on = note.addOns.includes(e.id)
              return <button key={e.id} type="button" aria-pressed={on} onClick={() => changeNote({ addOns: on ? note.addOns.filter(id => id !== e.id) : [...note.addOns, e.id] })}>{e.label}</button>
            })}
          </div>
        </>)}

        {section('tests', '', <>
          <Field label="POCUS/FAST" rows={1} value={note.pocus} onChange={pocus => changeNote({ pocus })} />
          <Field label="ECG interpretation" rows={1} value={note.ecg} onChange={ecg => changeNote({ ecg })} />
        </>)}

        {section('labs', '', <>
          {panels.map(panel => (
            <fieldset className="panel" key={panel.label}>
              <legend>{panel.label}</legend>
              {panel.fields.map(f => <LabBox key={f.id} field={f} value={patient.labs[f.id] ?? ''} onChange={v => changePatient({ labs: { ...patient.labs, [f.id]: v } })} />)}
            </fieldset>
          ))}
          <h3>Other tests <small>Leave a result blank while it is pending</small></h3>
          {patient.results.map(r => (
            <div className="item" key={r.id}>
              <b>{r.test}</b>
              <input aria-label={`${r.test} result`} placeholder="Pending" value={r.value} autoComplete="off" spellCheck
                onChange={e => changePatient({ results: patient.results.map(x => (x.id === r.id ? { ...x, value: e.target.value } : x)) })} />
              <button type="button" aria-label={`Remove ${r.test}`} onClick={() => changePatient({ results: patient.results.filter(x => x.id !== r.id) })}>Remove</button>
            </div>
          ))}
          <AddBox label="Add a test" hint="Add a test, then Enter" onAdd={test => onChange(old => ({ ...old, results: [...old.results, { id: crypto.randomUUID(), test, value: '' }] }))} />
        </>)}

        {section('problem', '', <Field label="Working diagnosis" value={patient.problem} onChange={problem => changePatient({ problem })} />)}
        {section('advice', '', <Field label="Advice" rows={2} value={note.advice} onChange={advice => changeNote({ advice })} />)}
        {section('plan', '', <Field label="Plan, one item on each line" rows={2} value={note.plan} onChange={plan => changeNote({ plan })} />)}
        {section('review', 'Status and to-dos stay on the board, not in the note', <>
          <div className="row">
            <Time label="Review at" value={patient.nextReviewAt} onChange={nextReviewAt => changePatient({ nextReviewAt })} />
            <div className="field">
              <label htmlFor="status">Status</label>
              <select id="status" value={patient.status} onChange={e => changePatient({ status: e.target.value as Status })}>
                {statuses.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
              </select>
            </div>
          </div>
          <Todos patient={patient} onChange={onChange} />
        </>)}
      </main>

      <aside aria-label="Finished note">
        <div className="gaps" role="status">
          {gaps.length === 0 ? <p><b className="done">Nothing missing.</b></p> : <>
            <p><b className="todo">{gaps.length === 1 ? '1 thing' : `${gaps.length} things`} to check.</b></p>
            {gaps.map(g => <button key={g.message} type="button" className="link" onClick={() => goTo(g.section)}>{g.message}</button>)}
          </>}
        </div>
        <div className="paper" ref={paper}>
          {lines.map((l, i) => (
            <div key={i} className={l.missing && 'missing'} style={{ '--in': l.text.search(/\S/) } as CSSProperties}><span>{l.text}</span></div>
          ))}
        </div>
        <div className="copy">
          <button ref={copyButton} type="button" className="main" onClick={copy}>{copyState === 'done' ? 'Copied' : 'Copy note'} <kbd>Ctrl Enter</kbd></button>
          <p role="status">
            {copyState === 'blocked' ? <b className="todo">The browser blocked copying. The note is selected: press Ctrl C.</b>
              : copied && copied.text !== text ? <b className="todo">Changed since you copied it at {clock(copied.at)}.</b>
              : copied ? `Copied at ${clock(copied.at)}` : 'Copies as plain text'}
          </p>
        </div>
      </aside>
    </div>
  )
}

interface MeasureBoxProps<U extends TempUnit | SugarUnit> { id: string; label: string; units: U[]; value: Measure<U>; onType: (typed: string) => void; onSwitch: () => void }

function MeasureBox<U extends TempUnit | SugarUnit>({ id, label, units, value, onType, onSwitch }: MeasureBoxProps<U>) {
  const check = checkMeasure(value)
  return (
    <div className="field wide">
      <label htmlFor={id}>{label} {check === 'ok' && <span>= {inOtherUnit(value)} {otherUnit(value.unit)}</span>}</label>
      <div className="with-after">
        <input id={id} inputMode="decimal" autoComplete="off" value={value.typed} aria-invalid={check === 'impossible'} onChange={e => onType(e.target.value)} />
        <select aria-label={`${label} unit`} value={value.unit} onChange={onSwitch}>{units.map(u => <option key={u}>{u}</option>)}</select>
      </div>
    </div>
  )
}

function LabBox({ field, value, onChange }: { field: LabField; value: string; onChange: (v: string) => void }) {
  const { usual, unit } = field
  const check = checkLab(field, value)
  const against = usual && check === 'ok' ? (+value < usual[0] ? 'low' : +value > usual[1] ? 'high' : '') : ''
  return (
    <div className="field">
      <label htmlFor={field.id}>{field.shown ?? field.name}</label>
      <input id={field.id} inputMode="decimal" autoComplete="off" value={value} aria-invalid={check === 'impossible'} onChange={e => onChange(e.target.value)} />
      {usual && <small>{against ? <b className="todo">{against}, </b> : ''}{usual[0]} to {usual[1]} {unit}</small>}
    </div>
  )
}

/** A 24-hour clock box. The browser's own time box shows AM and PM on many computers, which would not match the note. */
function Time({ label, hideLabel, value, onChange }: { label: string; hideLabel?: boolean; value: number | undefined; onChange: (at: number | undefined) => void }) {
  const [draft, setDraft] = useState<string>() // only while typing
  const wrong = !!draft?.trim() && atTime(draft, Date.now()) === undefined
  return (
    <label className={hideLabel ? 'field time bare' : 'field time'}>
      <span>{label}</span>
      <input inputMode="numeric" placeholder="18:45" maxLength={5} autoComplete="off" aria-invalid={wrong}
        value={draft ?? (value === undefined ? '' : clock(value))}
        onChange={e => {
          setDraft(e.target.value)
          const at = atTime(e.target.value, Date.now())
          if (at !== undefined || !e.target.value.trim()) onChange(at)
        }}
        onBlur={() => setDraft(undefined)} />
    </label>
  )
}

interface ExamRowProps { template: ExamTemplate; exam: Exam | undefined; onChange: (e: Exam) => void; score: Gcs; onScore: (g: Gcs) => void }

function ExamRow({ template, exam = { state: 'not_examined', normal: '', abnormal: '', parts: {} }, onChange, score, onScore }: ExamRowProps) {
  const [helper, setHelper] = useState(false)
  const { state } = exam
  const choose = (next: ExamState) => {
    const parts = { ...exam.parts }
    for (const [id, sentence] of Object.entries(template.normalParts ?? {})) {
      if (next === 'normal' && !parts[id]?.trim()) parts[id] = sentence
      if (next !== 'normal' && parts[id] === sentence) parts[id] = '' // a normal finding we filled in never stays behind
    }
    onChange({ ...exam, parts, state: next, normal: next === 'normal' && !exam.normal.trim() ? template.normal : exam.normal })
  }
  return (
    <div className="exam">
      <Choice legend={template.label} name={`exam-${template.id}`} options={examStates} value={state} onChange={choose} />
      {template.id === 'neurological' && <button type="button" aria-expanded={helper} onClick={() => setHelper(!helper)}>GCS helper</button>}
      {state !== 'not_examined' && template.parts && (
        <div className="parts">
          {template.parts.map(part => (
            <fieldset key={part.label}>
              <legend>{part.label}</legend>
              {part.boxes.map(b => (
                <label key={b.id}>
                  {b.name && <span>{b.name}</span>}
                  <input aria-label={`${part.label} ${b.name}`.trim()} autoComplete="off" spellCheck value={exam.parts[b.id] ?? ''} onChange={e => onChange({ ...exam, parts: { ...exam.parts, [b.id]: e.target.value } })} />
                </label>
              ))}
            </fieldset>
          ))}
        </div>
      )}
      {state !== 'not_examined' && (
        <textarea aria-label={template.parts ? `${template.label}, anything else` : `${template.label}, ${state}`} placeholder={template.parts && 'Anything else'} rows={state === 'abnormal' && !template.parts ? 2 : 1}
          spellCheck autoComplete="off" value={exam[state]} onChange={e => onChange({ ...exam, [state]: e.target.value })} />
      )}
      {state === 'abnormal' && template.prompts && <p className="note">Think of: {template.prompts}</p>}
      {helper && template.id === 'neurological' && <GcsHelper score={score} onChange={onScore} />}
    </div>
  )
}

const scores = (max: number) => [...Array.from({ length: max }, (_, i) => [i + 1, String(i + 1)] as const), ['NT', 'NT'] as const] as (readonly [GcsScore, string])[]

function GcsHelper({ score, onChange }: { score: Gcs; onChange: (g: Gcs) => void }) {
  const result = gcs(score)
  return (
    <div className="gcs">
      <Choice legend="Eyes" name="gcs-eyes" options={scores(4)} value={score.eyes} onChange={eyes => onChange({ ...score, eyes })} />
      <Choice legend="Verbal" name="gcs-verbal" options={scores(5)} value={score.verbal} onChange={verbal => onChange({ ...score, verbal })} />
      <Choice legend="Motor" name="gcs-motor" options={scores(6)} value={score.motor} onChange={motor => onChange({ ...score, motor })} />
      <p role="status">
        <b>{result ? `GCS ${result.text}` : 'Incomplete'}</b>{' '}
        {result?.airwayAtRisk && <b className="error">Airway at risk</b>}
        {result && result.total === undefined && 'No total, because a part was not testable (NT).'}
        {!result && 'Choose all three. Nothing is added to the note until then.'}
      </p>
      <button type="button" onClick={() => onChange({})}>Clear GCS</button>
    </div>
  )
}
