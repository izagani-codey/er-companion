import type { Edit } from '../types'
import type { Line } from './text'

/** What was changed by hand: the lines of the form that were replaced, and what stands there now. */
export function editsBetween(form: Line[], typed: string[]): Edit[] {
  const was = form.map(l => l.text)
  // same[i][j] = how many lines the rest of the form and the rest of the typed note have in common
  const same = Array.from({ length: was.length + 1 }, () => Array<number>(typed.length + 1).fill(0))
  for (let i = was.length - 1; i >= 0; i--)
    for (let j = typed.length - 1; j >= 0; j--)
      same[i]![j] = was[i] === typed[j] ? 1 + same[i + 1]![j + 1]! : Math.max(same[i + 1]![j]!, same[i]![j + 1]!)

  const edits: Edit[] = []
  let [i, j] = [0, 0]
  while (i < was.length || j < typed.length) {
    if (was[i] === typed[j]) { i++; j++; continue }
    const [at, from] = [i, j]
    while ((i < was.length || j < typed.length) && was[i] !== typed[j]) {
      if (j === typed.length || (i < was.length && same[i + 1]![j]! >= same[i]![j + 1]!)) i++
      else j++
    }
    edits.push({ at, after: was[at - 1], before: was[i], was: was.slice(at, i), now: typed.slice(from, j) })
  }
  return edits
}

/**
 * Puts the changes made by hand back on top of what the form gives now. When the form has since changed the same lines,
 * the form wins, so an old number never stays in the note. Those changes come back in `lost`.
 */
export function applyEdits(form: Line[], edits: Edit[]): { lines: Line[]; lost: Edit[] } {
  const lines: Line[] = []
  const lost: Edit[] = []
  let done = 0
  for (const edit of edits) {
    const { at, after, before, was, now } = edit
    const fits = (i: number) => (was.length ? was.every((text, k) => form[i + k]?.text === text) : form[i - 1]?.text === after || form[i]?.text === before)
    const [place] = Array.from({ length: form.length + 1 - done }, (_, k) => done + k).filter(fits).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))
    if (place === undefined) { if (was.length || now.some(text => text.trim())) lost.push(edit); continue }
    lines.push(...form.slice(done, place), ...now.map(text => ({ text, own: true as const })))
    done = place + was.length
  }
  return { lines: [...lines, ...form.slice(done)], lost }
}
