import { useEffect, useRef, useState } from 'react'
import { cards, checked, findCards, written, type Card } from '../content/reference'
import { findPictures, toPicture } from '../pictures'
import { pictures as store } from '../store'
import type { Picture } from '../types'
import { Field } from './fields'

const topics = [...new Set(cards.map(c => c.topic))]

/** Opens on top of whatever is being written, so closing it goes straight back to the same box. */
export function Reference({ onClose }: { onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const files = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [pictures, setPictures] = useState<Picture[]>([])
  const [openId, setOpenId] = useState<string>() // the picture shown large
  const [problem, setProblem] = useState('')
  useEffect(() => {
    box.current?.showModal()
    store.all().then(setPictures, () => setProblem('The pictures could not be opened.'))
  }, [])

  const add = async (chosen: File[]) => {
    const problems: string[] = []
    const have = new Set(pictures.map(p => p.image))
    for (const file of chosen) {
      const picture = await toPicture(file).catch(() => undefined)
      if (!picture) problems.push(`${file.name} is not a picture this app can open.`)
      else if (have.has(picture.image)) problems.push(`${file.name} is already here.`)
      else {
        have.add(picture.image)
        await store.put(picture).then(() => setPictures(old => [...old, picture]), () => problems.push(`${file.name} could NOT be saved.`))
      }
    }
    setProblem(problems.join(' '))
  }
  const change = (picture: Picture) => {
    setPictures(old => old.map(p => (p.id === picture.id ? picture : p)))
    store.put(picture).then(() => setProblem(''), () => setProblem('Your last change to this picture is NOT SAVED.'))
  }
  const remove = (picture: Picture) => {
    if (!confirm(`Remove ${picture.title.trim() || 'this picture'}?\n\nIts note goes with it. There is no undo.`)) return
    store.delete(picture.id).then(() => { setPictures(old => old.filter(p => p.id !== picture.id)); back() }, () => setProblem('The picture could not be removed.'))
  }
  const back = () => { setOpenId(undefined); search.current?.focus() }

  const searching = query.trim() !== ''
  const found = findCards(query)
  const foundPictures = findPictures(query, pictures)
  const count = found.length + foundPictures.length
  const open = pictures.find(p => p.id === openId)

  const list = (of: Card[], showTopic?: true) => (
    <div className="cards">
      {of.map(c => (
        <article key={c.title}>
          <h3>{c.title}{showTopic && <small>{c.topic}</small>}</h3>
          {c.lines.map(l => <p key={l}>{l}</p>)}
        </article>
      ))}
    </div>
  )
  const gallery = foundPictures.length > 0 && (
    <div className="gallery">
      {foundPictures.map(p => <button key={p.id} type="button" onClick={() => setOpenId(p.id)}><img src={p.image} alt="" /><span>{p.title.trim() || 'Picture'}</span></button>)}
    </div>
  )

  return (
    // Keys typed here must not reach the shortcuts of the note underneath.
    <dialog ref={box} className="reference" aria-label="Reference" onClose={onClose} onKeyDown={e => e.stopPropagation()}
      onCancel={e => { if (open && e.target === box.current) { e.preventDefault(); back() } }}>
      <div className="search">
        <input ref={search} type="search" autoFocus aria-label="Search the reference" placeholder="Search a sign or condition, such as mur" autoComplete="off" value={query} onChange={e => { setQuery(e.target.value); setOpenId(undefined) }} />
        <button type="button" onClick={() => files.current?.click()}>Add pictures</button>
        <input ref={files} type="file" hidden multiple accept="image/*" onChange={e => { add([...e.target.files ?? []]); e.target.value = '' }} />
        <button type="button" onClick={() => box.current?.close()}>Close <kbd>Esc</kbd></button>
      </div>
      <p className="unchecked">{checked ?? `Written ${written} from teaching posters and public sources. No doctor has checked the cards or the ready-made picture notes yet, so do not rely on them for a patient.`}</p>
      {problem && <p className="problem" role="alert">{problem} <button type="button" onClick={() => setProblem('')}>OK</button></p>}
      {open ? <PictureView key={open.id} picture={open} onChange={change} onBack={back} onRemove={() => remove(open)} /> : (
        <div className="results" tabIndex={-1}>
          <p role="status" className="note">{searching ? (count ? `${count} found` : `Nothing found for “${query.trim()}”. Try fewer letters.`) : ''}</p>
          {searching ? <>{list(found, true)}{gallery}</> : <>
            <section>
              <h2>Pictures <small>Teaching pictures only, never a patient. They stay on this computer.</small></h2>
              {gallery || <p className="note">None yet. Press Add pictures and choose one or more from this computer.</p>}
            </section>
            {topics.map(t => <section key={t}><h2>{t}</h2>{list(cards.filter(c => c.topic === t))}</section>)}
          </>}
        </div>
      )}
    </dialog>
  )
}

function PictureView({ picture, onChange, onBack, onRemove }: { picture: Picture; onChange: (p: Picture) => void; onBack: () => void; onRemove: () => void }) {
  const [big, setBig] = useState(false)
  return (
    <div className="picture">
      <div className="scroll">
        <button type="button" className={big ? 'big' : ''} aria-label={big ? 'Make the picture smaller' : 'Make the picture bigger'} onClick={() => setBig(!big)}><img src={picture.image} alt={picture.title} /></button>
      </div>
      <div className="about">
        <button type="button" autoFocus onClick={onBack}>Back to the list</button>
        <Field label="Title" value={picture.title} onChange={title => onChange({ ...picture, title })} />
        <Field label="Note" rows={6} value={picture.note} onChange={note => onChange({ ...picture, note })} />
        <p className="note">Click the picture to make it bigger. Saved as you type.</p>
        <button type="button" className="danger" onClick={onRemove}>Remove this picture</button>
      </div>
    </div>
  )
}
