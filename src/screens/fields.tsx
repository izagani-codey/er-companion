import { useId, useState, type ReactNode } from 'react'

// Spellcheck is on while typing. The finished note shows no red lines until it is clicked to change it by hand.
interface FieldProps { label: string; value: string; onChange: (v: string) => void; hint?: string; rows?: number; maxLength?: number; after?: ReactNode; carried?: { from: string; accept: string; onAccept: () => void } }

export function Field({ label, value, onChange, hint, rows, maxLength, after, carried }: FieldProps) {
  const id = useId()
  const shared = { id, value, placeholder: hint, maxLength, autoComplete: 'off', spellCheck: true }
  return (
    <div className={carried ? 'field carried' : 'field'}>
      <label htmlFor={id}>{label}</label>
      <div className="with-after">
        {rows
          ? <textarea {...shared} rows={rows} onChange={e => onChange(e.target.value)} />
          : <input {...shared} onChange={e => onChange(e.target.value)} />}
        {after}
      </div>
      {carried && <p>{carried.from} <button type="button" onClick={carried.onAccept}>{carried.accept}</button> or type to change it</p>}
    </div>
  )
}

/** Adds on Enter, and also on clicking away, so nothing typed here is ever left out of the note. */
export function AddBox({ label, hint, onAdd }: { label: string; hint: string; onAdd: (text: string) => void }) {
  const [text, setText] = useState('')
  const add = () => { if (text.trim()) { onAdd(text.trim()); setText('') } }
  return (
    <input aria-label={label} placeholder={hint} value={text} autoComplete="off" spellCheck
      onChange={e => setText(e.target.value)} onBlur={add}
      onKeyDown={e => { if (e.key === 'Enter' && !e.ctrlKey) add() }} />
  )
}

interface ChoiceProps<T extends string | number> { legend: string; name: string; options: readonly (readonly [T, string])[]; value: T | undefined; onChange: (v: T) => void }

/** Radio buttons drawn as one strip. Arrow keys work because they are real radio buttons. */
export function Choice<T extends string | number>({ legend, name, options, value, onChange }: ChoiceProps<T>) {
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      <div>
        {options.map(([v, text]) => (
          <label key={v} data-value={v}>
            <input type="radio" name={name} checked={value === v} onChange={() => onChange(v)} />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
