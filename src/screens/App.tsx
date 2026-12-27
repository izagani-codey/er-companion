import { useEffect, useRef, useState } from 'react'
import { clock } from '../note/vitals'
import { edited, expired, reviewAt, upgrade } from '../patients'
import { load, loadAll, onChangeElsewhere, remove, save } from '../store'
import { blankNote, blankPatient } from '../templates/admission'
import type { NoteType, Patient } from '../types'
import { Board } from './Board'
import { PatientView } from './PatientView'
import { Reference } from './Reference'

const HIDE_AFTER = 5 * 60 * 1000

/** Leaving a box first adds whatever was still being typed in it. */
export const finishTyping = () => (document.activeElement as HTMLElement | null)?.blur()

export function App() {
  const [patients, setPatients] = useState<Patient[]>()
  const latest = useRef<Patient[]>([]) // what is on screen right now, for changes that arrive before the next draw
  const [openId, setOpenId] = useState<string>() // none = the board
  const [saved, setSaved] = useState<number | 'failed'>()
  const [now, setNow] = useState(Date.now)
  const [hidden, setHidden] = useState(false)
  const [looking, setLooking] = useState(false) // the reference is open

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
  const add = (type: NoteType) => {
    const now = Date.now()
    const p = { ...blankPatient(now), notes: [blankNote(type, now)] }
    go(p.id)
    show([...latest.current, p])
  }

  useEffect(() => {
    loadAll().then(list => {
      const upgraded = list.map(upgrade)
      show([...upgraded, ...latest.current])
      upgraded.forEach((p, i) => { if (!list[i]!.notes) save(p).catch(failed) }) // written by an older version
    }, () => { show(latest.current); failed() })
    onChangeElsewhere(id => {
      load(id).then(found => {
        const others = latest.current.filter(p => p.id !== id)
        if (!found) show(others)
        else if (others.length === latest.current.length) show([...others, upgrade(found)])
        else show(latest.current.map(p => (p.id === id ? upgrade(found) : p)))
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
    events.forEach(e => window.addEventListener(e, awake, { passive: true, capture: true }))
    return () => { clearTimeout(timer); events.forEach(e => window.removeEventListener(e, awake, true)) }
  }, [])

  // Listens before everything else, so the key that shows the screen again does nothing more.
  useEffect(() => {
    if (!hidden) return
    const show = (e: KeyboardEvent) => { e.preventDefault(); e.stopImmediatePropagation(); setHidden(false) }
    window.addEventListener('keydown', show, true)
    return () => window.removeEventListener('keydown', show, true)
  }, [hidden])

  const tabs = [...(patients ?? [])].sort((a, b) => a.notes[0]!.createdAt - b.notes[0]!.createdAt)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && e.code === 'KeyR') { e.preventDefault(); setLooking(true) }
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
              {p.bedLabel.trim() || 'New patient'}{(reviewAt(p) ?? Infinity) <= now && <em>late</em>}
            </button>
          ))}
          <button type="button" className="new" onClick={() => add('admission')}>+ New patient</button>
        </nav>
        <button type="button" className="look" title="Alt R" onClick={() => setLooking(true)}>Reference</button>
        <p role="status">{saved === 'failed' ? <strong>NOT SAVED. Copy your notes now.</strong> : saved ? `Saved ${clock(saved)}` : ''}</p>
        <span>Test version {__APP_VERSION__}. Made-up patients only.</span>
      </header>
      {patients && (open
        ? <PatientView key={open.id} patient={open} all={patients} onChange={f => change(open.id, f)} />
        : <Board patients={patients} now={now} onOpen={go} onAdd={add} onChange={change} onDelete={drop} />)}
      {looking && <Reference onClose={() => setLooking(false)} />}
      {hidden && <button type="button" className="cover" onClick={() => setHidden(false)}>Hidden. Press any key to show</button>}
    </div>
  )
}
