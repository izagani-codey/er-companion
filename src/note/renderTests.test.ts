import { expect, test } from 'vitest'
import { upgrade } from '../patients'
import { blankPatient } from '../templates/admission'
import { ecgRows } from '../templates/ecg'
import { scans, titleOf } from '../templates/scans'
import type { Exam, Note, Patient } from '../types'
import { carryForward } from './carryForward'
import { findGaps, renderNote, toText } from './renderNote'
import { restNormal, toggleSentence } from './renderTests'

const at = (h: number, m: number) => new Date(2026, 11, 27, h, m).getTime()
const patient = (n: Partial<Note> = {}): Patient => {
  const blank = blankPatient(at(18, 40))
  return { ...blank, bedLabel: 'Bed 4', allergies: 'NKDA', notes: [{ ...blank.notes[0]!, id: 'adm', ...n }] }
}
const text = (p: Patient, n = p.notes[p.notes.length - 1]!) => toText(renderNote(p, n))
const gaps = (p: Patient) => findGaps(p, p.notes[p.notes.length - 1]!).map(g => g.message)
const scan = (id: string) => scans.find(s => s.id === id)!
const row = (state: Exam['state'], typed = ''): Exam => ({ state, normal: state === 'normal' ? typed : '', abnormal: state === 'abnormal' ? typed : '', parts: {} })

test('a scan prints only what was answered, and lists the rest as not assessed', () => {
  const p = patient({ scans: { efast: { ruq: 'no free fluid', luq: 'no free fluid', heart: 'no pericardial effusion', 'sliding-right': 'lung sliding present', 'sliding-left': 'lung sliding present', 'pleura-right': 'no pleural effusion or hemothorax', 'pleura-left': 'no pleural effusion or hemothorax', impression: 'Negative eFAST' } } })
  expect(text(p)).toContain(`
POCUS eFAST: No free fluid in RUQ or LUQ. No pericardial effusion. Lung sliding present on both sides. No pleural effusion or hemothorax on either side.
   Not assessed: pelvis
   Impression: Negative eFAST`)
})

test('different answers on each side are never merged', () => {
  const out = text(patient({ scans: { efast: { ruq: 'free fluid', luq: 'no free fluid', pelvis: 'free fluid', 'sliding-right': 'lung sliding present', 'sliding-left': 'lung sliding absent' } } }))
  expect(out).toContain('Free fluid in RUQ and pelvis, no free fluid in LUQ. Lung sliding present on the right, lung sliding absent on the left.')
  expect(out).toContain('Not assessed: heart, pleural fluid')
})

test('one side that was not looked at is named', () => {
  expect(text(patient({ scans: { lung: { 'sliding-right': 'lung sliding present' } } }))).toContain('Not assessed: lung sliding on the left, pattern, pleural fluid')
})

test('a new scan claims nothing, and says so until it is filled in', () => {
  for (const s of scans) {
    const p = patient({ scans: { [s.id]: {} } })
    expect(renderNote(p, p.notes[0]!).find(l => l.text === `POCUS ${s.name}: NOT FILLED IN`)?.missing).toBe(true)
    expect(gaps(p)).toEqual([`${titleOf(s)} is added but not filled in`])
  }
})

test('indication, probe and images print only when given', () => {
  const p = patient({ scans: { aorta: { for: 'back pain', probe: 'curvilinear', images: 'images archived', proximal: '2.1', mid: '1.9', distal: '1.8', iliacs: 'normal iliac caliber', flap: 'no dissection flap', more: 'Bowel gas\nLimited view' } } })
  expect(text(p)).toContain(`
POCUS abdominal aorta (back pain): Aorta (outer to outer) proximal 2.1 cm, mid 1.9 cm, distal 1.8 cm. Normal iliac caliber. No dissection flap.
   Bowel gas
   Limited view
   Curvilinear probe, images archived`)
  expect(text(p)).not.toContain('Impression')
})

test('the operator prints when given, and a name alone does not make a scan look done', () => {
  const p = patient({ scans: { lung: { operator: 'Dr Example', probe: 'linear', 'pattern-right': 'diffuse B-lines' } } })
  expect(text(p)).toContain('\n   Operator Dr Example, linear probe')
  expect(text(patient({ scans: { lung: { operator: 'Dr Example' } } }))).toContain('POCUS lung: NOT FILLED IN')
})

test('the words for an aorta of exactly 3.0 cm agree in both scans', () => {
  expect(scan('aorta').impressions[0]).toBe('No abdominal aortic aneurysm (3.0 cm or less)')
  expect(scan('rush').parts.flatMap(p => p.boxes).find(b => b.id === 'aorta')!.options!.map(o => o[0])).toEqual(['aorta 3.0 cm or less, no aneurysm', 'aorta over 3.0 cm'])
})

test('an impossible size is left out, asked about and not called assessed', () => {
  const p = patient({ scans: { aorta: { proximal: '21', mid: '1.9', distal: '1.8', iliacs: 'normal iliac caliber', flap: 'no dissection flap' } } })
  expect(text(p)).not.toContain('21')
  expect(text(p)).toContain('Not assessed: aorta proximal')
  expect(gaps(p)).toEqual(['Aorta proximal 21 cm is not possible'])
})

test('"The rest is normal" fills only empty findings, and never the claims about images, sizes or complications', () => {
  const filled = restNormal(scan('efast'), { ruq: 'free fluid' })
  expect(filled).toMatchObject({ ruq: 'free fluid', luq: 'no free fluid', heart: 'no pericardial effusion' })
  expect(Object.keys(filled)).not.toEqual(expect.arrayContaining(['images']))
  for (const s of scans) for (const id of ['images', 'probe', 'for', 'impression', 'complications']) expect(restNormal(s, {})).not.toHaveProperty(id)
  expect(restNormal(scan('line'), {})).toEqual({})
  expect(restNormal(scan('block'), {})).toEqual({})
  expect(restNormal(scan('rush'), {})).not.toHaveProperty('collapse')
})

test('a procedure prints what was ticked, without a "not assessed" list', () => {
  const p = patient({ scans: { block: { block: 'fascia iliaca block', side: 'left', volume: '20', strength: '0.25', drug: 'bupivacaine', aspiration: 'negative aspiration before injection' } } })
  expect(text(p)).toContain('POCUS guided nerve block: Fascia iliaca block, left. 20 mL 0.25% bupivacaine. Negative aspiration before injection.')
  expect(text(p)).not.toMatch(/Not assessed|complications|tolerated/)
})

test('several scans print in the order they were added, before the typed line', () => {
  const out = text(patient({ scans: { rush: { lv: 'reduced LV contractility' }, efast: { ruq: 'free fluid' } }, pocus: 'Repeat in 1 hour' }))
  expect(out.indexOf('POCUS RUSH')).toBeLessThan(out.indexOf('POCUS eFAST'))
  expect(out.indexOf('POCUS eFAST')).toBeLessThan(out.indexOf('POCUS/FAST: Repeat in 1 hour'))
})

test('an ECG with only typed text prints as it did before', () => {
  expect(text(patient({ ecg: 'Sinus tachycardia' }))).toContain('\nECG interpretation: Sinus tachycardia')
  expect(text(patient())).not.toContain('ECG')
})

test('a full ECG prints in the order of the template', () => {
  const p = patient({
    ecgAt: at(18, 50), ecg: 'Sinus tachycardia, no acute ischemia',
    ecgBoxes: { for: 'chest pain', reviewed: 'personally and independently reviewed', rate: '104', rhythm: 'sinus tachycardia', regularity: 'regular', p: 'normal P waves', axis: 'normal axis', pr: '160', qrs: '90', qtc: '430', compared: 'No prior ECG available' },
    ecgRows: { st: row('abnormal', 'ST depression V4 to V6'), voltage: row('normal', ecgRows[0]!.normal) },
  })
  expect(text(p)).toContain(`
ECG 6:50 PM (chest pain), personally and independently reviewed:
   Rate 104 bpm, regular
   Sinus tachycardia, normal P waves
   Normal axis
   PR 160 ms, QRS 90 ms, QTc 430 ms
   Voltage and R waves: ${ecgRows[0]!.normal}
   ST segments: ST depression V4 to V6
   Not checked: T waves, conduction, inherited and strain, sodium channel, potassium and QT
   Compared with before: No prior ECG available
   Interpretation: Sinus tachycardia, no acute ischemia`)
})

test('an ECG part nobody touched never prints as normal', () => {
  const out = text(patient({ ecgBoxes: { rate: '80' } }))
  for (const r of ecgRows) expect(out).not.toContain(r.normal)
  expect(out).toContain('ECG:\n   Rate 80 bpm\n   Not checked: rhythm, axis, intervals, voltage and R waves,')
})

test('an ECG part marked abnormal has to be described', () => {
  const p = patient({ ecgRows: { t: row('abnormal') } })
  expect(text(p)).toContain('T waves: ABNORMAL, NOT DESCRIBED')
  expect(gaps(p)).toEqual(['ECG, T waves: abnormal but not described'])
})

test('a normal sentence that disagrees with a typed interval is pointed out', () => {
  const normal = (id: string) => ({ [id]: row('normal', ecgRows.find(r => r.id === id)!.normal) })
  const asked = (box: string, value: string, id: string) => gaps(patient({ ecgBoxes: { [box]: value }, ecgRows: normal(id) }))
  expect(asked('qrs', '99', 'sodium')).toEqual([])
  expect(asked('qrs', '100', 'sodium')).toEqual(['QRS is 100 ms, but Sodium channel is marked normal'])
  expect(asked('qtc', '499', 'potassium')).toEqual([])
  expect(asked('qtc', '500', 'potassium')).toEqual(['QTc is 500 ms, but Potassium and QT is marked normal'])
  expect(asked('pr', '200', 'conduction')).toEqual([])
  expect(asked('pr', '201', 'conduction')).toEqual(['PR is 201 ms, but Conduction is marked normal'])
  expect(asked('qrs', '120', 'conduction')).toEqual(['QRS is 120 ms, but Conduction is marked normal'])
})

test('an impossible interval is left out and asked about', () => {
  const p = patient({ ecgBoxes: { rate: '80', qtc: '4300' } })
  expect(text(p)).not.toContain('4300')
  expect(gaps(p)).toEqual(['QTc 4300 ms is not possible'])
})

test('a discharge lists the scans and ECGs of every note with their times, and carries none into its own boxes', () => {
  const p = patient({ scans: { efast: { ruq: 'free fluid', impression: 'Positive eFAST for RUQ fluid' } }, ecgBoxes: { rate: '104' } })
  const discharge = carryForward(p, 'discharge', at(21, 0))
  expect(discharge).toMatchObject({ scans: {}, ecgBoxes: {}, ecgRows: {} })
  const out = text({ ...p, notes: [...p.notes, discharge] })
  expect(out).toContain('POCUS eFAST 6:40 PM: Free fluid in RUQ.')
  expect(out).toContain('ECG 6:40 PM:\n   Rate 104 bpm')
})

test('a patient saved by 0.4.1 opens with its typed POCUS and ECG as they were', () => {
  const { scans: _, ecgBoxes: __, ecgRows: ___, ...old } = patient({ pocus: 'No free fluid', ecg: 'NSR' }).notes[0]!
  const p = upgrade({ ...patient(), notes: [old] })
  expect(text(p)).toContain('\nPOCUS/FAST: No free fluid\nECG interpretation: NSR')
})

test('every box has its own id, and every "normal" is one of the choices', () => {
  for (const s of scans) {
    const boxes = s.parts.flatMap(x => x.boxes)
    expect(new Set(boxes.map(b => b.id)).size).toBe(boxes.length)
    for (const b of boxes) if (b.normal) expect(b.options?.map(o => o[0])).toContain(b.normal)
  }
})

test('a normal impression that does not fit the findings is pointed out', () => {
  const negative = { ruq: 'free fluid', luq: 'no free fluid', impression: 'Negative eFAST' }
  expect(gaps(patient({ scans: { efast: negative } }))).toEqual(['eFAST: "Negative eFAST" does not fit "free fluid"'])
  expect(gaps(patient({ scans: { efast: { ...negative, ruq: 'no free fluid' } } }))).toEqual([])
  // The user's own cut-offs (27 Dec 2026): an aorta of exactly 3.0 cm is normal, a gallbladder wall of exactly 3 mm is thickened.
  const aneurysm = (mid: string, impression = scan('aorta').impressions[0]!) => gaps(patient({ scans: { aorta: { mid, impression } } }))
  expect(aneurysm('3.0')).toEqual([])
  expect(aneurysm('3.1')).toEqual(['Abdominal aorta: "No abdominal aortic aneurysm" does not fit 3.1 cm'])
  expect(aneurysm('3.1', 'No abdominal aortic aneurysm (under 3.0 cm)')).toHaveLength(1) // as saved by 0.7.0
  const wall = (mm: string) => gaps(patient({ scans: { biliary: { wall: mm, 'wall-is': 'not thickened' } } }))
  expect(wall('2.9')).toEqual([])
  expect(wall('3')).toEqual(['RUQ biliary: "not thickened" does not fit 3 mm'])
  const loop = (cm: string) => gaps(patient({ scans: { bowel: { loop: cm, 'loop-is': 'not dilated' } } }))
  expect(loop('2.4')).toEqual([])
  expect(loop('2.5')).toEqual(['Bowel: "not dilated" does not fit 2.5 cm'])
})

test('gallstones without cholecystitis is a fair impression', () => {
  expect(gaps(patient({ scans: { biliary: { stones: 'gallstones', impression: 'No acute sonographic evidence of cholecystitis' } } }))).toEqual([])
})

test('scan titles', () => {
  expect(scans.map(titleOf)).toEqual(['eFAST', 'RUSH', 'Limited echo', 'Lung', 'Breathing tube check', 'RUQ biliary', 'Renal and bladder', 'Abdominal aorta', 'Bowel', 'Guided venous access', 'Guided nerve block'])
})

test('a ready sentence is added to what was typed, never over it, and comes out again', () => {
  expect(toggleSentence('', 'Negative eFAST')).toBe('Negative eFAST')
  expect(toggleSentence('Repeat at 9 PM.', 'Negative eFAST')).toBe('Repeat at 9 PM. Negative eFAST')
  expect(toggleSentence('Repeat at 9 PM. Negative eFAST', 'Negative eFAST')).toBe('Repeat at 9 PM')
  expect(toggleSentence('A. B. C', 'B')).toBe('A. C')
  expect(toggleSentence('Negative eFAST. Repeat at 9 PM', 'Negative eFAST')).toBe('Repeat at 9 PM')
  expect(toggleSentence('', 'Positive eFAST for ')).toBe('Positive eFAST for ')
})

test('text added after a normal impression does not hide that it does not fit', () => {
  expect(gaps(patient({ scans: { efast: { ruq: 'free fluid', impression: 'Negative eFAST. Repeat at 9 PM' } } }))).toHaveLength(1)
  expect(gaps(patient({ scans: { aorta: { mid: '3.4', impression: 'No abdominal aortic aneurysm (under 3.0 cm). Bowel gas' } } }))).toHaveLength(1)
})
