import { useEffect, useRef, useState } from 'react'
import { cards, checked, findCards, written, type Card } from '../content/reference'

const topics = [...new Set(cards.map(c => c.topic))]

/** Opens on top of whatever is being written, so closing it goes straight back to the same box. */
export function Reference({ onClose }: { onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  useEffect(() => box.current?.showModal(), [])
  const found = findCards(query)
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
  return (
    // Keys typed here must not reach the shortcuts of the note underneath.
    <dialog ref={box} className="reference" aria-label="Reference" onClose={onClose} onKeyDown={e => e.stopPropagation()}>
      <div className="search">
        <input type="search" autoFocus aria-label="Search the reference" placeholder="Search a sign or condition, such as mur" autoComplete="off" value={query} onChange={e => setQuery(e.target.value)} />
        <button type="button" onClick={() => box.current?.close()}>Close <kbd>Esc</kbd></button>
      </div>
      <p className="unchecked">{checked ?? `Written ${written} from teaching posters and public sources. No doctor has checked these cards yet, so do not rely on them for a patient.`}</p>
      <div className="results" tabIndex={-1}>
        <p role="status" className="note">{query.trim() ? (found.length ? `${found.length} found` : `Nothing found for “${query.trim()}”. Try fewer letters.`) : ''}</p>
        {query.trim() ? list(found, true) : topics.map(t => <section key={t}><h2>{t}</h2>{list(cards.filter(c => c.topic === t))}</section>)}
      </div>
    </dialog>
  )
}
