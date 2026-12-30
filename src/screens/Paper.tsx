import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { toText } from '../note/renderNote'
import type { Line } from '../note/text'
import type { NoteType } from '../types'

interface PaperProps { type: NoteType; lines: Line[]; changed: boolean; paper: RefObject<HTMLDivElement | null>; onType: (text: string) => void; onUndo: () => void }

/** The finished note. A click turns it into a text box with the cursor at that spot, and leaving the box shows the colours again. */
export function Paper({ type, lines, changed, paper, onType, onUndo }: PaperProps) {
  const [cursor, setCursor] = useState<number>() // where writing starts, none = not writing
  const box = useRef<HTMLTextAreaElement>(null)
  const text = toText(lines)
  const writing = cursor !== undefined

  useEffect(() => {
    if (cursor === undefined) return
    box.current?.focus({ preventScroll: true })
    box.current?.setSelectionRange(cursor, cursor)
  }, [cursor])

  const click = () => {
    const at = getSelection()
    if (writing || (at && !at.isCollapsed)) return // text was selected, to copy a piece of the note
    const line = [...paper.current!.children].findIndex(d => d.contains(at?.anchorNode ?? null))
    setCursor(line < 0 ? text.length : toText(lines.slice(0, line)).length + (line && 1) + at!.anchorOffset)
  }

  return <>
    <div className="by-hand">
      <p>{writing ? 'What you write here stays in this note. It does not go to the form or the next note.' : changed ? <b>Changed by hand, in green.</b> : 'Click the note to change it by hand.'}</p>
      {!writing && changed && <button type="button" onClick={onUndo}>Undo my changes</button>}
      <button type="button" onMouseDown={e => e.preventDefault() /* leaving the box first would open it again */} onClick={() => setCursor(writing ? undefined : text.length)}>{writing ? 'Done' : 'Edit note'}</button>
    </div>
    <div className={`paper ${type}`} ref={paper} onClick={click}>
      {writing
        ? <textarea ref={box} aria-label="The finished note" spellCheck autoComplete="off" value={text} onChange={e => onType(e.target.value)}
            onKeyDown={e => { if (e.key === 'Escape') setCursor(undefined) }}
            onBlur={e => { if (document.activeElement !== e.target) setCursor(undefined) }} /> // going to another window and back keeps the box open
        : lines.map((l, i) => (
          <div key={i} className={l.missing ? 'missing' : l.own ? 'own' : l.carried && 'blue'} style={{ '--in': l.text.search(/\S/) } as CSSProperties}><span>{l.text}</span></div>
        ))}
    </div>
  </>
}
