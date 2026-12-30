import { expect, test } from 'vitest'
import { edited, expired, keepLonger, removeNote, sameLabel, sortForBoard, startNote, upgrade, whenDue } from './patients'
import { blankPatient } from './templates/admission'

const HOUR = 3_600_000
const now = new Date(2026, 11, 25, 22, 5).getTime()
const p = (over = {}) => ({ ...blankPatient(now), ...over })
const due = (bedLabel: string, nextReviewAt?: number) => p({ bedLabel, notes: [{ ...p().notes[0]!, nextReviewAt }] })

test('an edit gives a patient 48 hours from now', () => {
  const later = edited(p(), now + 5 * HOUR)
  expect(expired(later, now + 53 * HOUR - 1)).toBe(false)
  expect(expired(later, now + 53 * HOUR)).toBe(true)
})

test('Keep 48 hours more adds up when used again, and a later edit never shortens it', () => {
  const kept = keepLonger(keepLonger(p()))
  expect(expired(kept, now + 144 * HOUR - 1)).toBe(false)
  expect(expired(kept, now + 144 * HOUR)).toBe(true)
  expect(edited(kept, now + HOUR).expiresAt).toBe(kept.expiresAt)
})

test('the board puts the most overdue first and patients without a review last', () => {
  const list = [due('none'), due('soon', now + HOUR), due('late', now - HOUR), due('just late', now - 1)]
  expect(sortForBoard(list).map(x => x.bedLabel)).toEqual(['late', 'just late', 'soon', 'none'])
})

test('says how late or how soon a review is', () => {
  expect(whenDue(now - 25 * 60_000, now)).toEqual({ late: true, text: '25 min late' })
  expect(whenDue(now, now)).toEqual({ late: true, text: 'now' })
  expect(whenDue(now + 70 * 60_000, now)).toEqual({ late: false, text: 'in 1 h 10 min' })
  expect(whenDue(now + 2 * HOUR, now)).toEqual({ late: false, text: 'in 2 h' })
})

test('notices two patients with the same bed label', () => {
  const a = p({ bedLabel: 'Bed 4' })
  expect(sameLabel(a, [a, p({ bedLabel: ' bed 4 ' })])).toBe(true)
  expect(sameLabel(a, [a, p({ bedLabel: 'Bed 5' })])).toBe(false)
  expect(sameLabel(p(), [p(), p()])).toBe(false)
})

test('a patient saved by version 0.2.0 opens with nothing lost', () => {
  const old = {
    id: 'x', bedLabel: 'Bed 4', age: '24', sex: 'F', allergies: 'NKDA', knownCase: 'NKMI', problem: '?Appendicitis', status: 'referred', expiresAt: 5, nextReviewAt: 7,
    vitals: { ...p().notes[0]!.vitals, pulse: '104' }, labs: { na: '138' }, results: [{ id: 'r1', test: 'WBC', value: '16.2' }, { id: 'r2', test: 'CT', value: '' }], todos: [{ id: 't', text: 'Call', done: false }],
    note: { createdAt: 3, receivedIn: 'ER', receivedBy: 'family', complaint: 'Pain', history: 'Since noon', pocus: '', ecg: 'Sinus', advice: 'NBM', plan: 'Review', exams: {}, addOns: ['trauma'], gcs: { eyes: 4 } },
  }
  const now = upgrade(old)
  const [note] = now.notes
  expect(now).toMatchObject({ id: 'x', bedLabel: 'Bed 4', status: 'referred', expiresAt: 5, todos: [{ text: 'Call', followUp: '' }] })
  expect(note).toMatchObject({ type: 'admission', createdAt: 3, receivedIn: 'ER', complaint: 'Pain', ecg: 'Sinus', addOns: ['trauma'], diagnosis: '?Appendicitis', nextReviewAt: 7, labs: { na: '138' }, vitals: { pulse: '104' }, carried: [] })
  expect(now.results).toMatchObject([{ test: 'WBC', value: '16.2', askedIn: note!.id, valueIn: note!.id }, { test: 'CT', value: '', askedIn: note!.id }])
  expect(now.results[1]!.valueIn).toBeUndefined()
  expect(upgrade(now)).toEqual(now)
})

test('removing a note takes its results with it and leaves the earlier notes alone', () => {
  const base = p()
  const second = { ...base.notes[0]!, id: 'second', type: 'reassessment' as const }
  const r = { id: '1', test: 'WBC', askedIn: base.notes[0]!.id, value: '16', valueIn: 'second', followUp: '' }
  const after = removeNote({ ...base, notes: [...base.notes, second], results: [r, { ...r, id: '2', test: 'CRP', askedIn: 'second' }] }, 'second')
  expect(after.notes).toEqual(base.notes)
  expect(after.results).toEqual([{ ...r, value: '', valueIn: undefined }])
})

test('neurological boxes that were renamed or removed keep what was typed in them', () => {
  const old = p()
  const parts = { supinator: '2+', plantar: 'downgoing', babinski: 'negative', knee: '1+' }
  const saved = { ...old, notes: [{ ...old.notes[0]!, exams: { neurological: { state: 'abnormal', normal: '', abnormal: 'Slurred', parts } } }] }
  const exam = upgrade(saved).notes[0]!.exams.neurological!
  expect(exam.parts).toEqual({ brachioradialis: '2+', knee: '1+' })
  expect(exam.abnormal).toBe('Slurred\nPlantar response: downgoing\nBabinski: negative')
  expect(upgrade(upgrade(saved))).toEqual(upgrade(saved))
})

test('starting a reassessment on an untouched new patient replaces the empty admission', () => {
  const fresh = { ...p(), bedLabel: 'Bed 4', age: '61' }
  expect(startNote(fresh, 'reassessment', now).notes.map(n => [n.type, n.summary])).toEqual([['reassessment', '']])
  const written = { ...fresh, notes: [{ ...fresh.notes[0]!, complaint: 'Pain' }] }
  expect(startNote(written, 'reassessment', now).notes.map(n => n.type)).toEqual(['admission', 'reassessment'])
  const byHand = { ...fresh, notes: [{ ...fresh.notes[0]!, edits: [{ at: 1, was: [], now: ['Pain'] }] }] }
  expect(startNote(byHand, 'reassessment', now).notes.map(n => n.type)).toEqual(['admission', 'reassessment'])
})
