import { useState } from 'react'
import { carryForward } from '../note/carryForward'
import { clock } from '../note/renderNote'
import { removeNote } from '../patients'
import type { NoteType, Patient } from '../types'
import { finishTyping } from './App'
import { Editor } from './Editor'

const names: Record<NoteType, string> = { admission: 'Admission', reassessment: 'Reassessment', discharge: 'Discharge' }

/** One patient: a sheet for each note, and buttons to start the next one. */
export function PatientView({ patient, all, onChange }: { patient: Patient; all: Patient[]; onChange: (f: (p: Patient) => Patient) => void }) {
  const [openId, setOpenId] = useState<string>() // none = the newest
  const newest = patient.notes[patient.notes.length - 1]!
  const note = patient.notes.find(n => n.id === openId) ?? newest
  const open = (id: string | undefined) => { finishTyping(); setOpenId(id) }
  const start = (type: 'reassessment' | 'discharge') => {
    open(undefined)
    onChange(p => ({ ...p, notes: [...p.notes, carryForward(p, type, Date.now())] }))
  }
  const remove = () => {
    if (!confirm(`Remove this ${note.type}?\n\nEverything typed in it goes, including results. The other notes stay. There is no undo.`)) return
    open(undefined)
    onChange(p => removeNote(p, note.id))
  }

  return (
    <Editor key={note.id} patient={patient} note={note} all={all} onChange={onChange}>
      <nav className="sheets" aria-label="Notes">
        {patient.notes.map(n => <button key={n.id} type="button" className={n.type} aria-current={n === note || undefined} onClick={() => open(n.id)}>{names[n.type]} {clock(n.createdAt)}</button>)}
        {newest.type !== 'discharge' && <>
          <button type="button" className="start" onClick={() => start('reassessment')}>+ Reassessment</button>
          <button type="button" className="start" onClick={() => start('discharge')}>+ Discharge</button>
        </>}
        {note === newest && note.type !== 'admission' && <button type="button" className="danger" onClick={remove}>Remove</button>}
      </nav>
    </Editor>
  )
}
