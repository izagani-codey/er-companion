import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { gcs } from '../calc/gcs'
import { clock, findGaps, renderNote, toText } from '../note/renderNote'
import { atTime, checkVital, mindText, type VitalKey } from '../note/vitals'
import { blankNote, blankPatient, exams, type ExamTemplate } from '../templates/admission'
import type { Exam, ExamState, Gcs, GcsScore, Note, Patient, VitalSet } from '../types'
import { AddBox, Choice, Field } from './fields'

const sections = [
  ['patient', 'Patient'], ['complaint', 'Complaint'], ['history', 'History'], ['vitals', 'Vital signs'], ['exam', 'Examination'],
  ['results', 'Results'], ['problem', 'Diagnosis'], ['treatment', 'Treatment'], ['plan', 'Plan'], ['review', 'Next review'],
] as const
type SectionId = (typeof sections)[number][0]

const examStates = [['not_examined', 'Not examined'], ['normal', 'Normal'], ['abnormal', 'Abnormal']] as const
const vitalFields: [VitalKey, string][] = [['sbp', 'BP upper'], ['dbp', 'BP lower'], ['pulse', 'Pulse'], ['rr', 'Resp rate'], ['spo2', 'SpO₂'], ['temp', 'Temp']]
const newId = () => crypto.randomUUID()

function goTo(id: string) {
  const section = document.getElementById(id)
  section?.scrollIntoView({ block: 'start' })
  section?.querySelector<HTMLElement>('input, textarea, select')?.focus({ preventScroll: true })
}

export function Editor() {
  const [patient, setPatient] = useState(blankPatient)
  const [note, setNote] = useState(() => blankNote(Date.now()))
  const [active, setActive] = useState<string>('patient')
  const [copied, setCopied] = useState<{ text: string; at: number }>()
  const [copyState, setCopyState] = useState<'idle' | 'done' | 'blocked'>('idle')
  const copyButton = useRef<HTMLButtonElement>(null)
  const paper = useRef<HTMLDivElement>(null)

  const changePatient = (patch: Partial<Patient>) => setPatient(old => ({ ...old, ...patch }))
  const changeNote = (patch: Partial<Note>) => setNote(old => ({ ...old, ...patch }))

  const lines = renderNote(patient, note)
  const text = toText(lines)
  const gaps = findGaps(patient, note)
  const started = text !== toText(renderNote(blankPatient(), blankNote(note.createdAt)))

  // shortcut: nothing is saved yet, so ask before closing. Remove when step 2 adds autosave.
  useEffect(() => {
    if (!started) return
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [started])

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
      setCopied({ text, at: Date.now() })
      setCopyState('done')
      setTimeout(() => setCopyState('idle'), 2000)
    } catch {
      if (paper.current) getSelection()?.selectAllChildren(paper.current)
      setCopyState('blocked')
    }
  }

  const vitals = patient.vitals
  const changeVitals = (patch: Partial<VitalSet>) => changePatient({ vitals: { ...vitals, takenAt: vitals.takenAt ?? Date.now(), ...patch } })
  const shown = exams.filter(e => !e.addOn || note.addOns.includes(e.id))
  const pending = patient.results.filter(r => !r.value.trim()).length
  const examined = shown.filter(e => (note.exams[e.id]?.state ?? 'not_examined') !== 'not_examined').length

  const status: Record<SectionId, [string, ('todo' | 'done')?]> = {
    patient: !patient.allergies.trim() ? ['Allergies?', 'todo'] : ['Done', 'done'],
    complaint: note.complaint.trim() ? ['Done', 'done'] : [''],
    history: note.history.trim() ? ['Done', 'done'] : [''],
    vitals: [vitals.takenAt === undefined ? '' : clock(vitals.takenAt)],
    exam: [`${examined} of ${shown.length}`],
    results: pending ? [`${pending} pending`, 'todo'] : patient.results.length ? ['Done', 'done'] : [''],
    problem: patient.problem.trim() ? ['Done', 'done'] : [''],
    treatment: patient.treatments.length ? [String(patient.treatments.length)] : [''],
    plan: note.plan.trim() ? ['Done', 'done'] : [''],
    review: [patient.nextReviewAt === undefined ? '' : clock(patient.nextReviewAt)],
  }

  const section = (id: SectionId, aside: string, children: ReactNode) => (
    <section id={id} onFocus={() => setActive(id)} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{sections.find(s => s[0] === id)![1]} {aside && <small>{aside}</small>}</h2>
      {children}
    </section>
  )

  return (
    <div className="app">
      <header>
        <h1>ER companion</h1>
        <p>Test version. Nothing is saved yet, so closing this window clears the note. Made-up patients only.</p>
        <span>Version {__APP_VERSION__}</span>
      </header>

      <div className="who">
        <strong>{patient.bedLabel.trim() || 'New patient'}</strong>
        <span>{patient.age}{patient.sex}</span>
        <b>{note.complaint.split('\n')[0]}</b>
        <span className="end"><b>Admission</b> started {clock(note.createdAt)}</span>
      </div>

      <nav aria-label="Sections">
        {sections.map(([id, name]) => (
          <button key={id} type="button" aria-current={active === id || undefined} onClick={() => goTo(id)}>
            {name} <span className={status[id][1]}>{status[id][0]}</span>
          </button>
        ))}
        <p>Alt with Up or Down changes section. Ctrl with Enter copies the note.</p>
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
          <Field label="Allergies" hint="What, and what happened" value={patient.allergies} onChange={allergies => changePatient({ allergies })}
            after={<button type="button" onClick={() => changePatient({ allergies: 'NKDA' })}>NKDA</button>} />
          <Field label="Background" hint="Past illness, regular medicines" rows={1} value={patient.background} onChange={background => changePatient({ background })} />
        </>)}

        {section('complaint', '', <Field label="Presenting complaint" rows={1} value={note.complaint} onChange={complaint => changeNote({ complaint })} />)}
        {section('history', '', <Field label="History of the complaint" rows={3} value={note.history} onChange={history => changeNote({ history })} />)}

        {section('vitals', '', <>
          <div className="vitals">
            {vitalFields.map(([key, name]) => (
              <div className="field" key={key}>
                <label htmlFor={key}>{name}</label>
                <input id={key} inputMode="decimal" autoComplete="off" value={vitals[key]} aria-invalid={checkVital(key, vitals[key]) === 'impossible'}
                  onChange={e => changeVitals({ [key]: e.target.value })} />
              </div>
            ))}
            <div className="field">
              <label htmlFor="oxygen">Oxygen</label>
              <select id="oxygen" value={vitals.oxygen} onChange={e => changeVitals({ oxygen: e.target.value as VitalSet['oxygen'] })}>
                <option value="">Not set</option><option value="air">Air</option><option value="on O2">On oxygen</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="mind">Mind</label>
              <select id="mind" value={vitals.mind} onChange={e => changeVitals({ mind: e.target.value as VitalSet['mind'] })}>
                <option value="">Not set</option>
                {Object.entries(mindText).map(([k, name]) => <option key={k} value={k}>{name}</option>)}
              </select>
            </div>
            <Time label="Taken at" value={vitals.takenAt} onChange={takenAt => changePatient({ vitals: { ...vitals, takenAt } })} />
          </div>
          <div role="alert">{gaps.filter(g => g.section === 'vitals').map(g => <p className="error" key={g.message}>{g.message}. It is left out of the note.</p>)}</div>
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

        {section('results', 'Leave a result blank while it is pending', <>
          {patient.results.map(r => (
            <div className="item" key={r.id}>
              <b>{r.test}</b>
              <input aria-label={`${r.test} result`} placeholder="Pending" value={r.value} autoComplete="off" spellCheck
                onChange={e => changePatient({ results: patient.results.map(x => (x.id === r.id ? { ...x, value: e.target.value } : x)) })} />
              <button type="button" aria-label={`Remove ${r.test}`} onClick={() => changePatient({ results: patient.results.filter(x => x.id !== r.id) })}>Remove</button>
            </div>
          ))}
          <AddBox label="Add a test" hint="Add a test, then Enter" onAdd={test => setPatient(old => ({ ...old, results: [...old.results, { id: newId(), test, value: '' }] }))} />
        </>)}

        {section('problem', '', <Field label="Working diagnosis" value={patient.problem} onChange={problem => changePatient({ problem })} />)}

        {section('treatment', '', <>
          {patient.treatments.map(t => (
            <div className="item" key={t.id}>
              <Time label={`Time of ${t.text}`} hideLabel value={t.at} onChange={at => at !== undefined && changePatient({ treatments: patient.treatments.map(x => (x.id === t.id ? { ...x, at } : x)) })} />
              <span>{t.text}</span>
              <button type="button" aria-label={`Remove ${t.text}`} onClick={() => changePatient({ treatments: patient.treatments.filter(x => x.id !== t.id) })}>Remove</button>
            </div>
          ))}
          <AddBox label="Add a treatment" hint="Add a treatment, then Enter" onAdd={t => setPatient(old => ({ ...old, treatments: [...old.treatments, { id: newId(), at: Date.now(), text: t }] }))} />
        </>)}

        {section('plan', '', <Field label="Plan, one item on each line" rows={3} value={note.plan} onChange={plan => changeNote({ plan })} />)}
        {section('review', '', <Time label="Review at" value={patient.nextReviewAt} onChange={nextReviewAt => changePatient({ nextReviewAt })} />)}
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

/** A 24-hour clock box. The browser's own time box shows AM and PM on many computers, which would not match the note. */
function Time({ label, hideLabel, value, onChange }: { label: string; hideLabel?: boolean; value: number | undefined; onChange: (at: number | undefined) => void }) {
  const [draft, setDraft] = useState<string>() // only while she is typing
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

function ExamRow({ template, exam = { state: 'not_examined', normal: '', abnormal: '' }, onChange, score, onScore }: ExamRowProps) {
  const [helper, setHelper] = useState(false)
  const choose = (state: ExamState) => onChange({ ...exam, state, normal: state === 'normal' && !exam.normal.trim() ? template.normal : exam.normal })
  return (
    <div className="exam">
      <Choice legend={template.label} name={`exam-${template.id}`} options={examStates} value={exam.state} onChange={choose} />
      {template.id === 'neurological' && <button type="button" aria-expanded={helper} onClick={() => setHelper(!helper)}>GCS helper</button>}
      {exam.state === 'normal' && <textarea aria-label={`${template.label}, normal`} rows={1} spellCheck autoComplete="off" value={exam.normal} onChange={e => onChange({ ...exam, normal: e.target.value })} />}
      {exam.state === 'abnormal' && <>
        <textarea aria-label={`${template.label}, abnormal findings`} rows={2} spellCheck autoComplete="off" value={exam.abnormal} onChange={e => onChange({ ...exam, abnormal: e.target.value })} />
        <p className="note">Think of: {template.prompts}</p>
      </>}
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
