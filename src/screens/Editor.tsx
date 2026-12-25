import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { gcs } from '../calc/gcs'
import { checkLab, findGaps, findings, linesOf, pendingIn, renderNote, shownExams, testsFor, toText, vitalsBefore, when } from '../note/renderNote'
import { bandText, scoreOf } from '../note/score'
import { atTime, bpFits, checkMeasure, checkVital, clock, inOtherUnit, meanPressure, otherUnit, switchUnit, typeTemp, type VitalKey } from '../note/vitals'
import { sameLabel } from '../patients'
import { exams, panels, type ExamBox, type ExamTemplate, type LabField } from '../templates/admission'
import type { CarriedField, Exam, ExamState, Gcs, GcsScore, Measure, Note, NoteType, Patient, Result, Status, SugarUnit, TempUnit, Todo, VitalSet } from '../types'
import { statuses, Todos } from './Board'
import { AddBox, Choice, Field } from './fields'

const titles = {
  patient: 'Patient', complaint: 'C/O', history: 'History', vitals: 'Vitals', exam: 'O/E', tests: 'POCUS, ECG', labs: 'Labs', treatment: 'Treatment',
  problem: 'Diagnosis', ends: 'Loose ends', advice: 'Advice', followUp: 'Follow-up', plan: 'Plan', review: 'Review, to-dos',
}
type SectionId = keyof typeof titles
const layout: Record<NoteType, { order: SectionId[]; rename?: Partial<typeof titles>; start: SectionId }> = {
  admission: { order: ['patient', 'complaint', 'history', 'vitals', 'exam', 'tests', 'labs', 'problem', 'advice', 'plan', 'review'], start: 'patient' },
  reassessment: { order: ['patient', 'history', 'vitals', 'exam', 'tests', 'labs', 'problem', 'advice', 'plan', 'review'], rename: { history: 'S: subjective', problem: 'A: assessment', labs: 'New results' }, start: 'history' },
  discharge: { order: ['patient', 'complaint', 'history', 'vitals', 'exam', 'tests', 'labs', 'treatment', 'problem', 'ends', 'advice', 'followUp'], rename: { problem: 'Final diagnosis' }, start: 'complaint' },
}
const carriedNames: Record<CarriedField, [SectionId, string]> = {
  summary: ['patient', 'Background'], complaint: ['complaint', 'C/O'], history: ['history', 'History'], treatment: ['treatment', 'Treatment given'], diagnosis: ['problem', 'Diagnosis'],
}

const reasons: [Note['reason'], string][] = [['', 'Not set'], ['routine', 'Routine'], ['asked to review', 'Asked to review'], ['deterioration', 'Deterioration'], ['tracing after labs', 'Tracing after labs'], ['re-evaluation', 'Re-evaluation']]
const progresses = [['Better', 'Better'], ['Same', 'Same'], ['Worse', 'Worse']] as const
const levels = [['A', 'Alert'], ['C', 'New confusion'], ['V', 'Responds to voice'], ['P', 'Responds to pain'], ['U', 'Unresponsive']] as const
const scoreNames = { rr: 'resp', spo2: 'SpO₂', onOxygen: 'oxygen', sbp: 'BP', pulse: 'pulse', level: 'level', temp: 'temp' }
const examStates = [['not_examined', 'Not examined'], ['normal', 'Normal'], ['abnormal', 'Abnormal']] as const
const vitalFields: [VitalKey, string][] = [['sbp', 'BP upper'], ['dbp', 'BP lower'], ['pulse', 'Pulse, bpm'], ['rr', 'Resp, /min'], ['spo2', 'SpO₂, %']]

function goTo(id: string) {
  const section = document.getElementById(id)
  section?.scrollIntoView({ block: 'start' })
  section?.querySelector<HTMLElement>('input, textarea, select')?.focus({ preventScroll: true })
}

interface EditorProps { patient: Patient; note: Note; all: Patient[]; onChange: (f: (p: Patient) => Patient) => void; children: ReactNode }

export function Editor({ patient, note, all, onChange, children }: EditorProps) {
  const { vitals, type } = note
  const { order, rename, start } = layout[type]
  const [active, setActive] = useState<SectionId>(start)
  const [warn, setWarn] = useState(false)
  const [copyState, setCopyState] = useState<'idle' | 'done' | 'blocked'>('idle')
  const copyButton = useRef<HTMLButtonElement>(null)
  const paper = useRef<HTMLDivElement>(null)

  const changePatient = (patch: Partial<Patient>) => onChange(old => ({ ...old, ...patch }))
  const changeNote = (patch: Partial<Note>) => onChange(old => ({ ...old, notes: old.notes.map(n => (n.id === note.id ? { ...n, ...patch } : n)) }))
  const changeVitals = (patch: Partial<VitalSet>) => changeNote({ vitals: { ...vitals, takenAt: vitals.takenAt ?? Date.now(), ...patch } })
  const accept = (field: CarriedField) => ({ carried: note.carried.filter(f => f !== field) })
  /** The box for something that may have come from an earlier note. Typing in it counts as checking it. */
  const carry = (field: CarriedField, acceptText = 'Still right') => ({
    value: note[field],
    onChange: (v: string) => changeNote({ [field]: v, ...accept(field) }),
    carried: note.carried.includes(field) ? { from: type === 'discharge' ? 'From the earlier notes.' : 'From the admission.', accept: acceptText, onAccept: () => changeNote(accept(field)) } : undefined,
  })

  const earlier = patient.notes.slice(0, patient.notes.indexOf(note))
  const was = vitalsBefore(patient, note)
  const score = scoreOf(patient, vitals)
  const scoreWas = was && scoreOf(patient, was)
  const labBefore = (id: string) => earlier.findLast(n => n.labs[id]?.trim())?.labs[id]
  const examBefore = (e: ExamTemplate) => {
    const n = earlier.findLast(x => (x.exams[e.id]?.state ?? 'not_examined') !== 'not_examined' || (e.id === 'neurological' && gcs(x.gcs)))
    if (!n) return undefined
    const { parts, free } = n.exams[e.id] ? findings(e, n.exams[e.id]!) : { parts: [], free: '' }
    const score = e.id === 'neurological' && gcs(n.gcs)
    return `At ${when(n.createdAt, note.createdAt)}: ${[...parts, ...linesOf(free), ...(score ? [`GCS ${score.text}`] : [])].join('; ') || n.exams[e.id]?.state}`
  }

  const lines = renderNote(patient, note)
  const text = toText(lines)
  const gaps = findGaps(patient, note)
  const looseEnds = gaps.filter(g => g.looseEnd)
  if (sameLabel(patient, all)) gaps.unshift({ section: 'patient', message: `Another patient is also called ${patient.bedLabel.trim()}` })
  const copied = note.copied

  // A new patient starts in the bed label box, a later note at the first thing to write.
  useEffect(() => { if (!patient.bedLabel || type !== 'admission') goTo(patient.bedLabel ? start : 'patient') }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault()
        copyButton.current?.focus() // leaving a box first adds whatever was still being typed in it
        setTimeout(() => copyButton.current?.click())
      }
      if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault()
        const now = order.indexOf(active)
        goTo(order[Math.min(order.length - 1, Math.max(0, now + (e.key === 'ArrowDown' ? 1 : -1)))]!)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active])

  const copy = async (anyway = false) => {
    if (looseEnds.length && !anyway) { setWarn(true); return }
    setWarn(false)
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

  const shown = shownExams(note)
  const tests = testsFor(patient, note)
  const waiting = pendingIn(patient, note)
  const pending = waiting.length
  const openTodos = patient.todos.filter(t => !t.done)
  const changeResult = (id: string, patch: Partial<Result>) => changePatient({ results: patient.results.map(x => (x.id === id ? { ...x, ...patch } : x)) })
  const examined = shown.filter(e => (note.exams[e.id]?.state ?? 'not_examined') !== 'not_examined').length
  const done = (...typed: string[]): [string, 'done'?] => (typed.some(t => t.trim()) ? ['Done', 'done'] : [''])

  const field = (name: CarriedField): [string, ('done' | 'carry')?] => (note.carried.includes(name) ? ['Check', 'carry'] : done(note[name]))

  const status: Record<SectionId, [string, ('todo' | 'done' | 'carry')?]> = {
    patient: !patient.allergies.trim() ? ['Allergies?', 'todo'] : note.carried.includes('summary') ? ['Check', 'carry'] : ['Done', 'done'],
    complaint: field('complaint'),
    history: note.carried.includes('history') ? ['Check', 'carry'] : done(note.history, type === 'reassessment' ? note.complaint : ''),
    vitals: [vitals.takenAt === undefined ? '' : clock(vitals.takenAt)],
    exam: [`${examined} of ${shown.length}`],
    tests: done(note.pocus, note.ecg),
    labs: pending ? [`${pending} pending`, 'todo'] : done(...Object.entries(note.labs).map(([id, v]) => (id === 'gas' ? '' : v)), ...tests.map(r => r.value)),
    treatment: field('treatment'),
    problem: field('diagnosis'),
    ends: looseEnds.length ? [`${looseEnds.length} open`, 'todo'] : ['Done', 'done'],
    advice: done(note.advice),
    followUp: done(note.followUp),
    plan: done(note.plan),
    review: [note.nextReviewAt === undefined ? '' : clock(note.nextReviewAt)],
  }

  const title = (id: SectionId) => rename?.[id] ?? titles[id]
  const section = (id: SectionId, aside: string, children: ReactNode) => order.includes(id) && (
    <section id={id} onFocus={() => setActive(id)} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title(id)} {aside && <small>{aside}</small>}</h2>
      {children}
    </section>
  )

  return (
    <div className="editor">
      <div className="who">
        <strong>{patient.bedLabel.trim() || 'New patient'}</strong>
        <span>{patient.age}{patient.sex}</span>
        <b>{note.diagnosis.trim() || patient.notes[0]!.complaint.split('\n')[0]}</b>
        {children}
      </div>

      <nav aria-label="Sections">
        {order.map(id => (
          <button key={id} type="button" aria-current={active === id || undefined} onClick={() => goTo(id)}>
            {title(id)} <span className={status[id][1]}>{status[id][0]}</span>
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
              <select id="sex" value={patient.sex} onChange={e => changePatient({ sex: e.target.value as Patient['sex'], ...(e.target.value === 'M' && { pregnant: false }) })}>
                <option value="">Not set</option><option value="F">F</option><option value="M">M</option>
              </select>
            </div>
          </div>
          {patient.sex !== 'M' && <label className="tick"><input type="checkbox" checked={patient.pregnant} onChange={e => changePatient({ pregnant: e.target.checked })} /> Pregnant</label>}
          <p className="note">A bed or chair, never a name. The app cannot tell if you type a name.</p>
          {type === 'reassessment' && <>
            <div className="field">
              <label htmlFor="reason">Reason</label>
              <select id="reason" value={note.reason} onChange={e => changeNote({ reason: e.target.value as Note['reason'] })}>{reasons.map(([v, name]) => <option key={v} value={v}>{name}</option>)}</select>
            </div>
            <Field label="Background in one line" rows={1} {...carry('summary')} />
          </>}
          {type === 'admission' && <div className="pair">
            <Field label="Received in" value={note.receivedIn} onChange={receivedIn => changeNote({ receivedIn })} />
            <Field label="By" value={note.receivedBy} onChange={receivedBy => changeNote({ receivedBy })} />
          </div>}
          <Field label="Allergies" hint="What, and what happened" value={patient.allergies} onChange={allergies => changePatient({ allergies })}
            after={<button type="button" onClick={() => changePatient({ allergies: 'NKMA' })}>NKMA</button>} />
          <Field label="K/C/O" rows={1} value={patient.knownCase} onChange={knownCase => changePatient({ knownCase })}
            after={<button type="button" onClick={() => changePatient({ knownCase: 'NKMI' })}>NKMI</button>} />
        </>)}

        {section('complaint', '', <Field label="C/O" rows={1} {...carry('complaint', 'Fine as it is')} />)}
        {section('history', '', <>
          {type === 'reassessment' && <Field label="New complaints" rows={1} value={note.complaint} onChange={complaint => changeNote({ complaint })} />}
          <Field label={type === 'reassessment' ? 'How the patient feels, new symptoms, pain, intake, urine, nursing concerns' : 'Each line starts with a dash in the note'} rows={type === 'reassessment' ? 2 : 3} {...carry('history', 'Fine as it is')} />
        </>)}

        {section('vitals', was ? `Last set at ${when(was.takenAt ?? earlier[earlier.length - 1]!.createdAt, note.createdAt)} underneath${type === 'discharge' ? '. It prints unless you type a new set' : ''}` : '', <>
          <div className="vitals">
            {vitalFields.map(([key, name]) => (
              <div className="field" key={key}>
                <label htmlFor={key}>{name}</label>
                <input id={key} inputMode="decimal" autoComplete="off" value={vitals[key]} aria-invalid={checkVital(key, vitals[key]) === 'impossible'}
                  onChange={e => changeVitals({ [key]: e.target.value })} />
                {key === 'dbp' && bpFits(vitals) && <small className="block"><b>MAP {meanPressure(vitals)}</b></small>}
                {was?.[key as 'sbp'] && <small>was {was[key as 'sbp']}</small>}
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
              {was?.oxygen && <small>was {was.oxygen === 'room air' ? 'on room air' : was.oxygen}{was.oxygen === 'oxygen' && was.litres && ` ${was.litres} L`}</small>}
            </div>
            <MeasureBox id="temp" label="Temp" units={['°C', '°F']} value={vitals.temp} was={was?.temp} onType={t => changeVitals({ temp: typeTemp(vitals.temp, t) })} onSwitch={() => changeVitals({ temp: switchUnit<TempUnit>(vitals.temp) })} />
            <MeasureBox id="grbs" label="GRBS" units={['mg/dL', 'mmol/L']} value={vitals.grbs} was={was?.grbs} onType={typed => changeVitals({ grbs: { ...vitals.grbs, typed, was: '' } })} onSwitch={() => changeVitals({ grbs: switchUnit<SugarUnit>(vitals.grbs) })} />
            <div className="field mind"><Field label="Mind" value={vitals.mind} onChange={mind => changeVitals({ mind })} />{was?.mind && <small>was {was.mind}</small>}</div>
            <Time label="Taken at" value={vitals.takenAt} onChange={takenAt => changeNote({ vitals: { ...vitals, takenAt } })} />
          </div>
          <div className="score">
            <div className="field">
              <label htmlFor="level">Level, for NEWS2</label>
              <select id="level" value={vitals.level} onChange={e => changeVitals({ level: e.target.value as VitalSet['level'] })}>
                <option value="">{vitals.mind.trim().toLowerCase() === 'alert' ? 'Alert' : 'Not set'}</option>
                {levels.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
              </select>
            </div>
            <p role="status">
              {'why' in score ? <><b>NEWS2</b> <span className="muted">{score.why}</span></> : <>
                <b className={score.band === 'low' ? '' : 'error'}>NEWS2 {score.total}, {bandText[score.band]}</b>
                <small className="block">{Object.entries(score.parts).map(([k, n]) => `${scoreNames[k as 'rr']} ${n}`).join(', ')}</small>
              </>}
              {scoreWas && !('why' in scoreWas) && <small className="block">was {scoreWas.total}</small>}
            </p>
            <label className="tick"><input type="checkbox" checked={patient.scale2} onChange={e => {
              if (!e.target.checked || confirm('Use SpO₂ scale 2 for this patient?\n\nOnly for a known CO₂ retainer with a target of 88 to 92%. It scores low oxygen as normal.')) changePatient({ scale2: e.target.checked })
            }} /> SpO₂ scale 2, for a known CO₂ retainer</label>
          </div>
          <div role="alert">{gaps.filter(g => g.section === 'vitals' && g.message.includes('not possible')).map(g => <p className="error" key={g.message}>{g.message.replace(/\.$/, '')}{g.message.endsWith('?') ? '' : '.'} It is left out of the note.</p>)}</div>
        </>)}

        {section('exam', type === 'admission' ? 'Nothing counts as normal until you say so' : 'Always starts blank. Earlier findings are only for comparison', <>
          {shown.map(e => (
            <ExamRow key={e.id} template={e} exam={note.exams[e.id]} before={examBefore(e)} score={note.gcs} onScore={g => changeNote({ gcs: g })}
              onChange={exam => changeNote({ exams: { ...note.exams, [e.id]: exam } })} />
          ))}
          {type === 'reassessment' && <>
            <Field label="What has changed" rows={1} value={note.examChange} onChange={examChange => changeNote({ examChange })} />
            <Field label="Fluid balance" rows={1} value={note.fluid} onChange={fluid => changeNote({ fluid })} />
          </>}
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
          {panels.map(panel => {
            const vein = panel.venous !== undefined && note.labs.gas === panel.venous
            const change = (id: string, v: string) => changeNote({ labs: { ...note.labs, [id]: v } })
            return (
              <div key={panel.id}>
                <fieldset className="panel">
                  <legend>{panel.venous ? <select aria-label="Arterial or venous gas" value={vein ? panel.venous : ''} onChange={e => change('gas', e.target.value)}><option value="">ABG</option><option>{panel.venous}</option></select> : panel.label}</legend>
                  {panel.fields.map(f => <LabBox key={f.id} field={f} vein={vein} value={note.labs[f.id] ?? ''} was={labBefore(f.id)} onChange={v => change(f.id, v)} />)}
                </fieldset>
                <Field label={`${vein ? panel.venous : panel.label} interpretation`} rows={1} value={note.labs[`${panel.id}-text`] ?? ''} onChange={v => change(`${panel.id}-text`, v)} />
              </div>
            )
          })}
          <h3>Other tests <small>Leave a result blank while it is pending</small></h3>
          {tests.map(r => {
            const later = r.valueIn !== undefined && r.valueIn !== note.id // answered in a note after this one
            return (
              <div className="item" key={r.id}>
                <b>{r.test}</b>
                <input aria-label={`${r.test} result`} placeholder={later ? 'The result is in a later note' : 'Pending'} value={later ? '' : r.value} disabled={later} autoComplete="off" spellCheck
                  onChange={e => changeResult(r.id, { value: e.target.value, valueIn: e.target.value.trim() ? note.id : undefined })} />
                {r.askedIn === note.id && !later ? <button type="button" aria-label={`Remove ${r.test}`} onClick={() => changePatient({ results: patient.results.filter(x => x.id !== r.id) })}>Remove</button> : <span />}
              </div>
            )
          })}
          <AddBox label="Add a test" hint="Add a test, then Enter" onAdd={test => onChange(old => ({ ...old, results: [...old.results, { id: crypto.randomUUID(), test, askedIn: note.id, value: '', followUp: '' }] }))} />
        </>)}

        {section('treatment', '', <Field label="Everything advised in the earlier notes" rows={2} {...carry('treatment', 'Fine as it is')} />)}
        {section('problem', '', <>
          {type === 'reassessment' && <Choice legend="Compared with before" name="progress" options={progresses} value={note.progress || undefined} onChange={progress => changeNote({ progress })} />}
          <Field label={{ admission: 'Working diagnosis', reassessment: 'Current problems', discharge: 'Confirm the final diagnosis' }[type]} {...carry('diagnosis', type === 'discharge' ? 'Confirm' : 'Still right')} />
        </>)}
        {section('ends', 'Each one needs a result, under Labs, or a follow-up', <>
          {waiting.map(r => (
            <div className="item" key={r.id}>
              <b className="todo">{r.test}</b>
              <input aria-label={`${r.test} follow-up`} placeholder="Who checks it, and when" value={r.followUp} autoComplete="off" spellCheck onChange={e => changeResult(r.id, { followUp: e.target.value })} />
            </div>
          ))}
          {openTodos.map(t => {
            const changeTodo = (patch: Partial<Todo>) => changePatient({ todos: patient.todos.map(x => (x.id === t.id ? { ...x, ...patch } : x)) })
            return (
              <div className="item" key={t.id}>
                <label className="tick"><input type="checkbox" checked={false} onChange={() => changeTodo({ done: true })} /> {t.text}</label>
                <input aria-label={`${t.text} follow-up`} placeholder="Tick it off, or who does it and when" value={t.followUp} autoComplete="off" spellCheck onChange={e => changeTodo({ followUp: e.target.value })} />
              </div>
            )
          })}
          {!waiting.length && !openTodos.length && <p className="note">Nothing is left open.</p>}
        </>)}
        {section('advice', '', <Field label="Advice" rows={2} value={note.advice} onChange={advice => changeNote({ advice })} />)}
        {section('followUp', '', <Field label="Follow-up" rows={1} value={note.followUp} onChange={followUp => changeNote({ followUp })} />)}
        {section('plan', '', <Field label="Plan, one item on each line" rows={2} value={note.plan} onChange={plan => changeNote({ plan })} />)}
        {section('review', 'Status and to-dos stay on the board, not in the note', <>
          <div className="row">
            <Time label="Review at" look="future" value={note.nextReviewAt} onChange={nextReviewAt => changeNote({ nextReviewAt })} />
            <div className="field">
              <label htmlFor="status">Status</label>
              <select id="status" value={patient.status} onChange={e => changePatient({ status: e.target.value as Status })}>
                {statuses.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
              </select>
            </div>
          </div>
          {type === 'reassessment' && <Field label="What should trigger an earlier review" rows={1} value={note.earlierIf} onChange={earlierIf => changeNote({ earlierIf })} />}
          <Todos patient={patient} onChange={onChange} />
        </>)}
      </main>

      <aside aria-label="Finished note">
        <div className="gaps" role="status">
          {note.carried.length > 0 && <>
            <p><b className="carry">{note.carried.length === 1 ? '1 thing' : `${note.carried.length} things`} carried over to check.</b></p>
            {note.carried.map(f => <button key={f} type="button" className="link" onClick={() => goTo(carriedNames[f][0])}>{carriedNames[f][1]}</button>)}
          </>}
          {gaps.length === 0 ? !note.carried.length && <p><b className="done">Nothing missing.</b></p> : <>
            <p><b className="todo">{gaps.length === 1 ? '1 thing' : `${gaps.length} things`} to check.</b></p>
            {gaps.map(g => <button key={g.message} type="button" className="link" onClick={() => goTo(g.section)}>{g.message}</button>)}
          </>}
        </div>
        <div className={`paper ${type}`} ref={paper}>
          {lines.map((l, i) => (
            <div key={i} className={l.missing ? 'missing' : l.carried && 'blue'} style={{ '--in': l.text.search(/\S/) } as CSSProperties}><span>{l.text}</span></div>
          ))}
        </div>
        {warn && looseEnds.length > 0 && (
          <div className="warn" role="alert">
            <b>{looseEnds.length === 1 ? looseEnds[0]!.message : `${looseEnds.length} loose ends are still open`}.</b>
            <button type="button" autoFocus onClick={() => { setWarn(false); goTo('ends') }}>Go to loose ends</button>
            <button type="button" onClick={() => copy(true)}>Copy anyway</button>
          </div>
        )}
        <div className="copy">
          <button ref={copyButton} type="button" className="main" onClick={() => copy()}>{copyState === 'done' ? 'Copied' : 'Copy note'} <kbd>Ctrl Enter</kbd></button>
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

interface MeasureBoxProps<U extends TempUnit | SugarUnit> { id: string; label: string; units: U[]; value: Measure<U>; was?: Measure<U>; onType: (typed: string) => void; onSwitch: () => void }

function MeasureBox<U extends TempUnit | SugarUnit>({ id, label, units, value, was, onType, onSwitch }: MeasureBoxProps<U>) {
  const check = checkMeasure(value)
  return (
    <div className="field wide">
      <label htmlFor={id}>{label} {check === 'ok' && <span>= {inOtherUnit(value)} {otherUnit(value.unit)}</span>}</label>
      <div className="with-after">
        <input id={id} inputMode="decimal" autoComplete="off" value={value.typed} aria-invalid={check === 'impossible'} onChange={e => onType(e.target.value)} />
        <select aria-label={`${label} unit`} value={value.unit} onChange={onSwitch}>{units.map(u => <option key={u}>{u}</option>)}</select>
      </div>
      {was?.typed && <small>was {was.typed} {was.unit}</small>}
    </div>
  )
}

function LabBox({ field, vein, value, was, onChange }: { field: LabField; vein: boolean; value: string; was?: string; onChange: (v: string) => void }) {
  const { unit } = field
  const usual = vein ? undefined : field.usual // the ranges are for arterial blood
  const check = checkLab(field, value)
  const against = usual && check === 'ok' ? (+value < usual[0] ? 'low' : +value > usual[1] ? 'high' : '') : ''
  return (
    <div className="field">
      <label htmlFor={field.id}>{(vein && field.venous) || (field.shown ?? field.name)}</label>
      <input id={field.id} inputMode="decimal" autoComplete="off" value={value} aria-invalid={check === 'impossible'} onChange={e => onChange(e.target.value)} />
      {was && <small className="block">was {was}</small>}
      {usual && <small>{against ? <b className="todo">{against}, </b> : ''}{usual[0]} to {usual[1]} {unit}</small>}
    </div>
  )
}

/** Reads "6:45 pm", "645p" or "18:45". The button shows AM or PM and swaps it, because "6:45" alone has to be guessed. */
function Time({ label, value, look, onChange }: { label: string; value: number | undefined; look?: 'future'; onChange: (at: number | undefined) => void }) {
  const [draft, setDraft] = useState<string>() // only while typing
  const id = useId()
  const wrong = !!draft?.trim() && atTime(draft, Date.now(), look) === undefined
  const [time, half] = value === undefined ? ['', ''] : clock(value).split(' ')
  return (
    <div className="field time">
      <label htmlFor={id}>{label}</label>
      <div className="with-after">
        <input id={id} placeholder="6:45" maxLength={8} autoComplete="off" aria-invalid={wrong} value={draft ?? time}
          onChange={e => {
            setDraft(e.target.value)
            const at = atTime(e.target.value, Date.now(), look)
            if (at !== undefined || !e.target.value.trim()) onChange(at)
          }}
          onBlur={() => setDraft(undefined)} />
        {half && <button type="button" aria-label={`${half}, change to ${half === 'AM' ? 'PM' : 'AM'}`} onClick={() => onChange(atTime(`${time} ${half === 'AM' ? 'PM' : 'AM'}`, Date.now()))}>{half}</button>}
      </div>
    </div>
  )
}

interface ExamRowProps { template: ExamTemplate; exam: Exam | undefined; before?: string; onChange: (e: Exam) => void; score: Gcs; onScore: (g: Gcs) => void }

function ExamRow({ template, exam = { state: 'not_examined', normal: '', abnormal: '', parts: {} }, before, onChange, score, onScore }: ExamRowProps) {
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
      {before && <p className="before">{before}</p>}
      {state !== 'not_examined' && template.parts && (state === 'abnormal' || !template.partsOnlyAbnormal) && (
        <div className="parts">
          {template.parts.map(part => (
            <fieldset key={part.label}>
              {part.label && <legend>{part.label}</legend>}
              <div>
              {part.boxes.map(b => (
                <label key={b.id}>
                  {b.name && <span>{b.name}{b.hint && <small>{b.hint}</small>}</span>}
                  <PartBox box={b} label={`${part.label} ${b.name}`.trim()} value={exam.parts[b.id] ?? ''} onChange={v => onChange({ ...exam, parts: { ...exam.parts, [b.id]: v } })} />
                </label>
              ))}
              </div>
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

function PartBox({ box, label, value, onChange }: { box: ExamBox; label: string; value: string; onChange: (v: string) => void }) {
  if (!box.options) return <input aria-label={label} autoComplete="off" spellCheck value={value} onChange={e => onChange(e.target.value)} />
  const known = !value || box.options.some(([v]) => v === value)
  return (
    <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
      <option value="">Not done</option>
      {box.options.map(([v, shown]) => <option key={v} value={v}>{shown}</option>)}
      {!known && <option value={value}>{value}</option>}
    </select>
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
