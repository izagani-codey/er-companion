import { expect, test } from 'vitest'
import { edited, expired, keepLonger, sameLabel, sortForBoard, whenDue } from './patients'
import { blankPatient } from './templates/admission'

const HOUR = 3_600_000
const now = new Date(2026, 11, 25, 22, 5).getTime()
const p = (over = {}) => ({ ...blankPatient(now), ...over })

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
  const list = [p({ bedLabel: 'none' }), p({ bedLabel: 'soon', nextReviewAt: now + HOUR }), p({ bedLabel: 'late', nextReviewAt: now - HOUR }), p({ bedLabel: 'just late', nextReviewAt: now - 1 })]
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
