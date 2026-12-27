import type { ReactNode } from 'react'
import { restNormal, toggleSentence } from '../note/renderTests'
import type { ExamPart } from '../templates/admission'
import { comparisons, ecgFor, ecgImpressions, ecgParts, ecgRows } from '../templates/ecg'
import { scans, titleOf } from '../templates/scans'
import type { Note } from '../types'
import { ExamRow, Parts } from './ExamRow'
import { Field } from './fields'

interface FormProps { note: Note; onChange: (patch: Partial<Note>) => void }

const about = (indications: string[], probe: string): ExamPart[] => [
  { label: 'For', boxes: [{ id: 'for', name: '', suggest: indications }] },
  { label: 'Operator', boxes: [{ id: 'operator', name: '' }] },
  { label: 'Probe', boxes: [{ id: 'probe', name: '', suggest: [probe] }, { id: 'images', name: 'Images archived', options: [['images archived', 'Images archived']] }] },
]

/** A text box with ready sentences under it, each a button that puts it in or takes it out. */
function Ready({ label, value, sentences, onChange }: { label: string; value: string; sentences: string[]; onChange: (v: string) => void }) {
  return (
    <div className="ready">
      <Field label={label} rows={1} value={value} onChange={onChange} />
      {sentences.map(s => <button key={s} type="button" aria-pressed={value.includes(s)} onClick={() => onChange(toggleSentence(value, s))}>{s.trim()}{s.endsWith(' ') && ' …'}</button>)}
    </div>
  )
}

export function ScanForms({ note, onChange }: FormProps) {
  const change = (id: string, answers: Record<string, string>) => onChange({ scans: { ...note.scans, [id]: answers } })
  const remove = (id: string, title: string) => {
    const { [id]: gone, ...left } = note.scans
    if (Object.values(gone!).some(v => v.trim()) && !confirm(`Remove ${title}?\n\nEverything filled in for it goes. There is no undo.`)) return
    onChange({ scans: left })
  }
  return <>
    <div className="add-ons">
      <span>Add a POCUS scan:</span>
      {scans.filter(s => !note.scans[s.id]).map(s => <button key={s.id} type="button" onClick={() => change(s.id, {})}>{titleOf(s)}</button>)}
    </div>
    {Object.entries(note.scans).map(([id, answers]) => {
      const scan = scans.find(s => s.id === id)
      return scan && (
        <div key={id} className="scan" role="group" aria-label={titleOf(scan)}>
          <h3>{titleOf(scan)} <button type="button" onClick={() => remove(id, titleOf(scan))}>Remove</button></h3>
          <Parts blank="Not set" parts={[...about(scan.for, scan.probe), ...scan.parts]} answers={answers} onChange={a => change(id, a)} />
          {!scan.procedure && <button type="button" onClick={() => change(id, restNormal(scan, answers))}>The rest is normal</button>}
          <Field label="Anything else" rows={1} value={answers.more ?? ''} onChange={more => change(id, { ...answers, more })} />
          <Ready label="Impression" value={answers.impression ?? ''} sentences={scan.impressions} onChange={impression => change(id, { ...answers, impression })} />
        </div>
      )
    })}
    <Field label="POCUS/FAST, anything else" rows={1} value={note.pocus} onChange={pocus => onChange({ pocus })} />
  </>
}

const ecgAbout: ExamPart[] = [{ label: 'For', boxes: [{ id: 'for', name: '', suggest: ecgFor }, { id: 'reviewed', name: 'Reviewed by me', options: [['personally and independently reviewed', 'Reviewed by me']] }] }]

export function EcgForm({ note, onChange, time }: FormProps & { time: ReactNode }) {
  const { ecgBoxes, ecgRows: rows } = note
  return <>
    <details className="scan" open={note.ecgAt !== undefined || Object.keys(ecgBoxes).length > 0 || Object.keys(rows).length > 0 || undefined}>
      <summary>ECG in detail</summary>
      {time}
      <Parts blank="Not set" parts={[...ecgAbout, ...ecgParts]} answers={ecgBoxes} onChange={ecgBoxes => onChange({ ecgBoxes })} />
      {ecgRows.map(r => <ExamRow key={r.id} template={r} blank="Not checked" exam={rows[r.id]} onChange={exam => onChange({ ecgRows: { ...rows, [r.id]: exam } })} />)}
      <Ready label="Compared with before" value={ecgBoxes.compared ?? ''} sentences={comparisons} onChange={compared => onChange({ ecgBoxes: { ...ecgBoxes, compared } })} />
    </details>
    <Ready label="ECG interpretation" value={note.ecg} sentences={ecgImpressions} onChange={ecg => onChange({ ecg })} />
  </>
}
