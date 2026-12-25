import { useEffect, useRef, useState } from 'react'
import { clock } from '../note/renderNote'
import { edited, expired } from '../patients'
import { load, loadAll, onChangeElsewhere, remove, save } from '../store'
import { blankPatient } from '../templates/admission'
import type { Patient } from '../types'
import { Board } from './Board'
import { Editor } from './Editor'

const HIDE_AFTER = 5 * 60 * 1000

/** Leaving a box first adds whatever was still being typed in it. */
const finishTyping = () => (document.activeElement as HTMLElement | null)?.blur()

// A patient saved by an older version may lack newer fields.
const complete = (p: Patient): Patient => {
  const blank = blankPatient(p.note.createdAt)
  return { ...blank, ...p, vitals: { ...blank.vitals, ...p.vitals }, note: { ...blank.note, ...p.note } }
}

export function App() {
  const [patients, setPatients] = useState<Patient[]>()
  const latest = useRef<Patient[]>([]) // what is on screen right now, for changes that arrive before the next draw
  const [openId, setOpenId] = useState<string>() // none = the board
  const [saved, setSaved] = useState<number | 'failed'>()
  const [now, setNow] = useState(Date.now)
  const [hidden, setHidden] = useState(false)

  const show = (list: Patient[]) => { latest.current = list; setPatients(list) }
  const failed = () => setSaved('failed')
  const change = (id: string, f: (p: Patient) => Patient) => {
    const at = Date.now()
    show(latest.current.map(p => (p.id === id ? edited(f(p), at) : p)))
    const changed = latest.current.find(p => p.id === id)
    if (changed) save(changed).then(() => setSaved(Date.now()), failed)
  }
  const drop = (ids: string[]) => {
    show(latest.current.filter(p => !ids.includes(p.id)))
    for (const id of ids) remove(id).catch(failed)
  }
  const go = (id: string | undefined) => { finishTyping(); setOpenId(id) }
  const add = () => { const p = blankPatient(Date.now()); go(p.id); show([...latest.current, p]) }

  useEffect(() => {
    loadAll().then(list => show([...list.map(complete), ...latest.current]), () => { show(latest.current); failed() })
    onChangeElsewhere(id => {
      load(id).then(found => {
        const others = latest.current.filter(p => p.id !== id)
        if (!found) show(others)
        else if (others.length === latest.current.length) show([...others, complete(found)])
        else show(latest.current.map(p => (p.id === id ? complete(found) : p)))
      }, failed)
    })
    navigator.storage?.persist?.().catch(() => {})
    const tick = setInterval(() => setNow(Date.now()), 20_000)
    window.addEventListener('pagehide', finishTyping)
    return () => { clearInterval(tick); window.removeEventListener('pagehide', finishTyping) }
  }, [])

  useEffect(() => {
    const old = patients?.filter(p => expired(p, now)).map(p => p.id) ?? []
    if (old.length) drop(old)
  }, [now, patients])

  useEffect(() => {
    let timer = 0
    const awake = () => { clearTimeout(timer); timer = window.setTimeout(() => setHidden(true), HIDE_AFTER) }
    const events = ['keydown', 'pointerdown', 'pointermove', 'wheel']
    awake()
    events.forEach(e => window.addEventListener(e, awake, { passive: true }))
    return () => { clearTimeout(timer); events.forEach(e => window.removeEventListener(e, awake)) }
  }, [])

  // Listens before everything else, so the key that shows the screen again does nothing more.
  useEffect(() => {
    if (!hidden) return
    const show = (e: KeyboardEvent) => { e.preventDefault(); e.stopImmediatePropagation(); setHidden(false) }
    window.addEventListener('keydown', show, true)
    return () => window.removeEventListener('keydown', show, true)
  }, [hidden])

  const tabs = [...(patients ?? [])].sort((a, b) => a.note.createdAt - b.note.createdAt)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const digit = e.altKey && !e.ctrlKey && e.code.match(/^Digit(\d)$/)?.[1]
      if (!digit) return
      e.preventDefault()
      if (digit === '0') go(undefined)
      else if (tabs[+digit - 1]) go(tabs[+digit - 1]!.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    if (saved !== 'failed') return
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [saved])

  const open = patients?.find(p => p.id === openId)
  return (
    <div className={hidden ? 'app hidden' : 'app'}>
      <header>
        <nav aria-label="Patients">
          <button type="button" aria-current={!open || undefined} onClick={() => go(undefined)}>Board</button>
          {tabs.map((p, i) => (
            <button type="button" key={p.id} aria-current={p === open || undefined} title={i < 9 ? `Alt ${i + 1}` : undefined} onClick={() => go(p.id)}>
              {p.bedLabel.trim() || 'New patient'}{p.nextReviewAt !== undefined && p.nextReviewAt <= now && <em>late</em>}
            </button>
          ))}
          <button type="button" className="new" onClick={add}>+ New patient</button>
        </nav>
        <p role="status">{saved === 'failed' ? <strong>NOT SAVED. Copy your notes now.</strong> : saved ? `Saved ${clock(saved)}` : ''}</p>
        <span>Test version {__APP_VERSION__}. Made-up patients only.</span>
      </header>
      {patients && (open
        ? <Editor key={open.id} patient={open} all={patients} onChange={f => change(open.id, f)} />
        : <Board patients={patients} now={now} onOpen={go} onAdd={add} onChange={change} onDelete={drop} />)}
      {hidden && <button type="button" className="cover" onClick={() => setHidden(false)}>Hidden. Press any key to show</button>}
    </div>
  )
}
