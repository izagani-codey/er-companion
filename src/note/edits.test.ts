import { expect, test } from 'vitest'
import { applyEdits, editsBetween } from './edits'
import type { Line } from './text'

const form = (...texts: string[]): Line[] => texts.map(text => ({ text }))
const note = form('ADMISSION', 'C/O: Pain', 'Vitals: HR 104 bpm', 'O/E:', '   CVS: normal', 'P: 1. NBM')
/** What the note says when `typed` was written over `before` and the form now gives `after`. */
const later = (before: Line[], typed: string[], after = before) => {
  const { lines, lost } = applyEdits(after, editsBetween(before, typed))
  return { text: lines.map(l => l.text), lost: lost.map(e => e.now) }
}
const typed = (change: (lines: string[]) => void) => { const lines = note.map(l => l.text); change(lines); return lines }

test('without changes by hand the note is exactly what the form gives', () => {
  expect(applyEdits(note, [])).toEqual({ lines: note, lost: [] })
})

test('a line changed by hand stays while the rest of the form goes on changing', () => {
  const mine = typed(l => { l[1] = 'C/O: Pain since noon' })
  const { text, lost } = later(note, mine, form('ADMISSION', 'Allergies: NKDA', 'C/O: Pain', 'Vitals: HR 90 bpm', 'O/E:', 'P: 1. NBM'))
  expect(text).toEqual(['ADMISSION', 'Allergies: NKDA', 'C/O: Pain since noon', 'Vitals: HR 90 bpm', 'O/E:', 'P: 1. NBM'])
  expect(lost).toEqual([])
})

test('when the form changes a line that was changed by hand, the form wins and the old words are reported', () => {
  const mine = typed(l => { l[2] = 'Vitals: HR 104 bpm, after walking' })
  const { text, lost } = later(note, mine, form('ADMISSION', 'C/O: Pain', 'Vitals: HR 60 bpm', 'O/E:'))
  expect(text).toEqual(['ADMISSION', 'C/O: Pain', 'Vitals: HR 60 bpm', 'O/E:'])
  expect(lost).toEqual([['Vitals: HR 104 bpm, after walking']])
})

test('a line added by hand stays when only one of its neighbours changes', () => {
  const mine = typed(l => { l.splice(3, 0, 'Seen with the registrar') })
  expect(later(note, mine, form('ADMISSION', 'C/O: Pain', 'Vitals: HR 60 bpm', 'O/E:')).text).toEqual(['ADMISSION', 'C/O: Pain', 'Vitals: HR 60 bpm', 'Seen with the registrar', 'O/E:'])
  expect(later(note, mine, form('ADMISSION', 'C/O: Pain', 'Vitals: HR 104 bpm', 'Labs:')).text).toEqual(['ADMISSION', 'C/O: Pain', 'Vitals: HR 104 bpm', 'Seen with the registrar', 'Labs:'])
})

test('a line deleted by hand stays deleted until the form changes it', () => {
  const mine = typed(l => { l.splice(4, 1) })
  expect(later(note, mine).text).toEqual(mine)
  expect(later(note, mine, form('O/E:', '   CVS: murmur'))).toEqual({ text: ['O/E:', '   CVS: murmur'], lost: [[]] })
})

test('lines written by hand are marked, the others keep their own marks', () => {
  const blank: Line[] = [{ text: 'Allergies: NOT RECORDED', missing: true }, { text: 'O/E:' }]
  expect(applyEdits(blank, editsBetween(blank, ['Allergies: NOT RECORDED', 'O/E: well'])).lines).toEqual([{ text: 'Allergies: NOT RECORDED', missing: true }, { text: 'O/E: well', own: true }])
})

// The box on screen shows the result of its own edits, so one wrong character would make the cursor jump.
test('whatever is typed comes back exactly, also with repeated and empty lines', () => {
  let seed = 7
  const any = (n: number) => (seed = (seed * 48271) % 2147483647) % n
  const some = () => Array.from({ length: any(9) }, () => ['', 'a', 'b', '   a'][any(4)]!)
  for (let i = 0; i < 3000; i++) {
    const [before, after] = [some(), some()]
    expect(later(form(...before), after)).toEqual({ text: after, lost: [] })
  }
})
