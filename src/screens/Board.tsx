import { Fragment, useEffect } from 'react'
import { renderNote, toText, who } from '../note/renderNote'
import { scoreText } from '../note/score'
import { timeOf } from '../note/text'
import { clock } from '../note/vitals'
import { howLong, keepLonger, reviewAt, sortForBoard, whenDue } from '../patients'
import type { NoteType, Patient, Status } from '../types'
import { AddBox } from './fields'

export const statuses: [Status, string][] = [['active', 'Active'], ['awaiting_results', 'Awaiting results'], ['referred', 'Referred'], ['ready_to_go', 'Ready to go']]
const lastDiagnosis = (p: Patient) => p.notes.findLast(n => n.diagnosis.trim())?.diagnosis ?? p.notes[0]!.complaint.split('\n')[0]
const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? '' : 's'}`

interface BoardProps { patients: Patient[]; now: number; onOpen: (id: string) => void; onAdd: (type: NoteType) => void; onChange: (id: string, f: (p: Patient) => Patient) => void; onDelete: (ids: string[]) => void }

export function Board({ patients, now, onOpen, onAdd, onChange, onDelete }: BoardProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'n' || e.ctrlKey || e.altKey || e.metaKey || (e.target as HTMLElement).closest('input, select, textarea')) return
      e.preventDefault()
      onAdd('admission')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onAdd])

  const list = sortForBoard(patients)
  const late = list.filter(p => reviewAt(p) !== undefined && whenDue(reviewAt(p)!, now).late).length
  const askDelete = (p: Patient) => {
    const uncopied = p.notes.filter(n => n.copied?.text !== toText(renderNote(p, n))).map(n => n.type)
    if (confirm(`Delete ${p.bedLabel.trim() || 'this patient'}?\n\nAll notes and to-dos go with it. There is no undo.${uncopied.length ? `\n\nNot copied in its latest version: ${uncopied.join(', ')}.` : ''}`)) onDelete([p.id])
  }

  return (
    <main className="board">
      <div className="title">
        <h1>{list.length ? `${count(list.length, 'patient')}${late ? `, ${late} overdue` : ''}` : 'No patients yet'}</h1>
        <div>
          <button type="button" onClick={() => onAdd('reassessment')}>New patient, reassessment only</button>
          <button type="button" className="main" onClick={() => onAdd('admission')}>New patient <kbd>N</kbd></button>
        </div>
      </div>
      {!list.length && <p>Press N to add one. You can have as many open as you like, each in its own tab.</p>}
      {list.map((p, i) => {
        const review = reviewAt(p)
        const due = review === undefined ? undefined : whenDue(review, now)
        const newest = p.notes[p.notes.length - 1]!
        const score = p.notes.map(n => scoreText(p, n.vitals)).findLast(Boolean)
        const left = p.expiresAt - now
        return (
          <Fragment key={p.id}>
            {late > 0 && i === late && <div className="now">{clock(now)} now</div>}
            <article className={due?.late ? 'late' : ''}>
              <button type="button" className="open" onClick={() => onOpen(p.id)}>
                <span className="due">{due ? <>{clock(review!)}<small>{due.text}</small></> : <small>No review set</small>}</span>
                <strong>{p.bedLabel.trim() || 'New patient'}</strong>
                <span><b>{lastDiagnosis(p) || 'No diagnosis yet'}</b>
                  <small>{[who(p), p.allergies.trim() && `allergies ${p.allergies.trim()}`].filter(Boolean).join(', ')}{!p.allergies.trim() && <>{who(p) && ', '}<b className="todo">allergies not recorded</b></>}</small>
                  {score && <small className="block">{score}</small>}
                  {newest.type !== 'admission' && <small className="block">{newest.type === 'discharge' ? 'Discharge started' : 'Reassessed'} {clock(timeOf(newest))}</small>}</span>
              </button>
              <select aria-label="Status" value={p.status} onChange={e => onChange(p.id, old => ({ ...old, status: e.target.value as Status }))}>
                {statuses.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
              </select>
              <Todos patient={p} onChange={f => onChange(p.id, f)} />
              <div className="keep">
                <small className={left < 12 * 3_600_000 ? 'todo' : ''}>Deletes in {howLong(left)}</small>
                <button type="button" onClick={() => onChange(p.id, keepLonger)}>Keep 48 hours more</button>
                <button type="button" className="danger" onClick={() => askDelete(p)}>Delete</button>
              </div>
            </article>
          </Fragment>
        )
      })}
      {list.length > 1 && <button type="button" className="danger" onClick={() => { if (confirm(`Delete all ${list.length} patients and their notes?\n\nThere is no undo.`)) onDelete(list.map(p => p.id)) }}>Delete all {list.length} patients</button>}
    </main>
  )
}

export function Todos({ patient, onChange }: { patient: Patient; onChange: (f: (p: Patient) => Patient) => void }) {
  return (
    <div className="todos">
      {patient.todos.map(t => (
        <label key={t.id} className={t.done ? 'ticked' : ''}>
          <input type="checkbox" checked={t.done} onChange={() => onChange(p => ({ ...p, todos: p.todos.map(x => (x.id === t.id ? { ...x, done: !x.done } : x)) }))} />
          {t.text}
        </label>
      ))}
      <AddBox label="Add a to-do" hint="Add a to-do, then Enter" onAdd={text => onChange(p => ({ ...p, todos: [...p.todos, { id: crypto.randomUUID(), text, done: false, followUp: '' }] }))} />
    </div>
  )
}
