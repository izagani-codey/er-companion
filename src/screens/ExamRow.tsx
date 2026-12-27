import { useId, useState } from 'react'
import { gcs } from '../calc/gcs'
import { checkBox } from '../note/renderTests'
import type { ExamBox, ExamPart, ExamTemplate } from '../templates/admission'
import type { Exam, ExamState, Gcs, GcsScore } from '../types'
import { Choice } from './fields'

interface ExamRowProps { template: ExamTemplate; blank?: string; exam: Exam | undefined; before?: string; onChange: (e: Exam) => void; score?: Gcs; onScore?: (g: Gcs) => void }

export function ExamRow({ template, blank = 'Not examined', exam = { state: 'not_examined', normal: '', abnormal: '', parts: {} }, before, onChange, score, onScore }: ExamRowProps) {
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
      <Choice legend={template.label} name={`exam-${template.id}`} options={[['not_examined', blank], ['normal', 'Normal'], ['abnormal', 'Abnormal']]} value={state} onChange={choose} />
      {template.id === 'neurological' && <button type="button" aria-expanded={helper} onClick={() => setHelper(!helper)}>GCS helper</button>}
      {before && <p className="before">{before}</p>}
      {state !== 'not_examined' && template.parts && (state === 'abnormal' || !template.partsOnlyAbnormal) && (
        <Parts parts={template.parts} answers={exam.parts} onChange={parts => onChange({ ...exam, parts })} />
      )}
      {state !== 'not_examined' && (
        <textarea aria-label={template.parts ? `${template.label}, anything else` : `${template.label}, ${state}`} placeholder={template.parts && 'Anything else'} rows={state === 'abnormal' && !template.parts ? 2 : 1}
          spellCheck autoComplete="off" value={exam[state]} onChange={e => onChange({ ...exam, [state]: e.target.value })} />
      )}
      {state === 'abnormal' && template.prompts && <p className="note">Think of: {template.prompts}</p>}
      {helper && score && onScore && <GcsHelper score={score} onChange={onScore} />}
    </div>
  )
}

/** Rows of small boxes: a list to choose from, something to type, or a tick. */
export function Parts({ parts, blank = 'Not done', answers, onChange }: { parts: ExamPart[]; blank?: string; answers: Record<string, string>; onChange: (a: Record<string, string>) => void }) {
  return (
    <div className="parts">
      {parts.map(part => (
        <fieldset key={part.label}>
          {part.label && <legend>{part.label}</legend>}
          <div>
            {part.boxes.map(b => (
              <label key={b.id}>
                {b.name && <span>{b.name}{b.hint && <small>{b.hint}</small>}</span>}
                <PartBox box={b} blank={blank} label={`${part.label} ${b.name}`.trim()} value={answers[b.id] ?? ''} onChange={v => onChange({ ...answers, [b.id]: v })} />
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  )
}

function PartBox({ box, blank, label, value, onChange }: { box: ExamBox; blank: string; label: string; value: string; onChange: (v: string) => void }) {
  const id = useId()
  if (!box.options) return <>
    <input aria-label={label} autoComplete="off" spellCheck value={value} inputMode={box.limits && 'decimal'} aria-invalid={checkBox(box, value) === 'impossible'} list={box.suggest && id} onChange={e => onChange(e.target.value)} />
    {box.suggest && <datalist id={id}>{box.suggest.map(s => <option key={s} value={s} />)}</datalist>}
  </>
  const [only, ...others] = box.options
  if (only && !others.length) return <input type="checkbox" aria-label={label} checked={value === only[0]} onChange={e => onChange(e.target.checked ? only[0] : '')} />
  const known = !value || box.options.some(([v]) => v === value)
  return (
    <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
      <option value="">{blank}</option>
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
