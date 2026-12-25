import { expect, test } from 'vitest'
import { gcs } from './gcs'

test('adds the three parts', () => {
  expect(gcs({ eyes: 4, verbal: 5, motor: 6 })).toEqual({ text: '15 (E4 V5 M6)', total: 15, airwayAtRisk: false })
})

test('warns about the airway at 8 but not at 9', () => {
  expect(gcs({ eyes: 2, verbal: 2, motor: 4 })?.airwayAtRisk).toBe(true)
  expect(gcs({ eyes: 2, verbal: 3, motor: 4 })?.airwayAtRisk).toBe(false)
})

test('shows the parts and no total when any part is not testable', () => {
  expect(gcs({ eyes: 2, verbal: 'NT', motor: 4 })).toEqual({ text: 'E2 VNT M4', total: undefined, airwayAtRisk: false })
})

test('gives nothing until all three parts are chosen', () => {
  expect(gcs({ eyes: 4, verbal: 5 })).toBeUndefined()
  expect(gcs({})).toBeUndefined()
})
