import { expect, test } from 'vitest'
import { blankPatient, blankVitals, exams } from '../templates/admission'
import type { Exam, Note, Patient, Result } from '../types'
import { carryForward } from './carryForward'
import { editsBetween } from './edits'
import { findGaps, fromForm, renderNote, toText } from './renderNote'
import { scoreOf } from './score'

const at = (h: number, m: number) => new Date(2026, 11, 25, h, m).getTime()
const patient = (p: Partial<Patient> = {}, n: Partial<Note> = {}): Patient => {
  const blank = blankPatient(at(18, 40))
  return { ...blank, bedLabel: 'Bed 4', allergies: 'NKDA', ...p, notes: [{ ...blank.notes[0]!, id: 'adm', ...n }] }
}
const exam = (state: Exam['state'], text = '', parts = {}): Exam => ({ state, normal: state === 'normal' ? text : '', abnormal: state === 'abnormal' ? text : '', parts })
const last = (p: Patient) => p.notes[p.notes.length - 1]!
const text = (p: Patient, n = last(p)) => toText(renderNote(p, n))
const gaps = (p: Patient, n = last(p)) => findGaps(p, n).map(g => g.message)
const result = (test: string, value = '', more: Partial<Result> = {}): Result => ({ id: test, test, askedIn: 'adm', value, valueIn: value ? 'adm' : undefined, followUp: '', ...more })

test('prints a complete admission in the order and wording of the template', () => {
  const p = patient({
    age: '24', sex: 'F', knownCase: 'NKMI',
    results: [result('urine dip', 'clear'), result('WBC'), result('ultrasound')],
  }, {
    diagnosis: '?Appendicitis',
    vitals: { ...blankVitals, takenAt: at(18, 45), sbp: '112', dbp: '70', pulse: '104', rr: '18', spo2: '98', oxygen: 'room air', temp: { typed: '37.9', unit: '°C', was: '' }, mind: 'alert' },
    labs: { na: '138', k: '4.1', ph: '7.32', paco2: '48', be: '-3' },
    nextReviewAt: at(21, 40),
    receivedIn: 'a wheelchair', receivedBy: 'family', complaint: 'Vomiting and RIF pain, 1 day', history: 'Central pain, moved to RIF.\nVomited x3.',
    pocus: 'Free fluid in RIF\nNo pericardial fluid', ecg: 'Sinus tachycardia, no ST change',
    advice: 'IV fluids\nNBM', plan: 'Surgical review\n\nRepeat vitals hourly',
    exams: { abdomen: exam('abnormal', 'RIF tenderness, no guarding'), cvs: exam('normal', 'Heart sounds S1 S2 normal') },
    gcs: { eyes: 4, verbal: 5, motor: 6 },
  })
  expect(text(p)).toBe(`ADMISSION  Bed 4  25/12/2026 6:40 PM
Received in a wheelchair
By family
24F
Allergies: NKDA
K/C/O: NKMI
C/O: Vomiting and RIF pain, 1 day
- Central pain, moved to RIF.
- Vomited x3.
Vitals 6:45 PM: BP 112/70 mmHg (MAP 84), HR 104 bpm, RR 18/min, SpO2 98% on room air, T 37.9 °C, alert, NEWS2 1 (low)
O/E:
   CVS: Heart sounds S1 S2 normal
   Abdomen: RIF tenderness, no guarding
   GCS: 15 (E4 V5 M6)
   Not examined: PICCLE, respiratory, neurological, skin
POCUS/FAST: Free fluid in RIF
   No pericardial fluid
ECG interpretation: Sinus tachycardia, no ST change
Labs:
   Chem8: Na 138, K 4.1
   ABG: pH 7.32, PaCO2 48 mmHg, BE -3 mEq/L
   urine dip clear
Pending: WBC, ultrasound
Imp: ?Appendicitis
Advice: IV fluids
   NBM
P: 1. Surgical review
   2. Repeat vitals hourly
Next review: 9:40 PM`)
  expect(gaps(p)).toEqual([])
})

test('the normal sentences from the template', () => {
  expect(exams.find(e => e.id === 'cvs')?.normal).toBe('Heart sounds S1 S2 normal')
  expect(exams.find(e => e.id === 'respiratory')?.normal).toBe('B/L EAE with no added sounds')
})

test('the first line copes with only one half filled in', () => {
  expect(text(patient({}, { receivedIn: 'ER' }))).toContain('\nReceived in ER\n')
  expect(text(patient({}, { receivedBy: 'ambulance' }))).toContain('\nBy ambulance\n')
})

test('neurological prints each part that was filled in, and nothing for the rest', () => {
  const parts = { pupils: 'BL equally reactive', 'tone-ul': 'normal', 'tone-ll': 'increased', 'power-ul': '5/5', knee: '2+', 'heel-shin': 'impaired' }
  expect(text(patient({}, { exams: { neurological: exam('abnormal', 'Slurred speech', parts) } }))).toContain(`   Neurological:
      Pupils: BL equally reactive
      Tone: UL normal, LL increased
      Power: UL 5/5
      Reflexes: Knee 2+
      Coordination: heel-shin impaired
      Slurred speech
   Not examined: PICCLE, CVS, respiratory, abdomen, skin`)
})

test('an untouched examination prints as not examined and never as normal', () => {
  const out = text(patient())
  expect(out).toContain('Not examined: PICCLE, CVS, respiratory, abdomen, neurological, skin')
  for (const e of exams.filter(e => e.normal)) expect(out).not.toContain(e.normal)
  expect(out).not.toContain('Pupils')
})

test('missing allergies print NOT RECORDED, are marked, and are listed as a gap', () => {
  for (const allergies of ['', '   ']) {
    expect(renderNote(patient({ allergies }), last(patient({ allergies }))).find(l => l.text === 'Allergies: NOT RECORDED')?.missing).toBe(true)
    expect(gaps(patient({ allergies }))).toContain('Allergies not recorded')
  }
})

test('after changing Normal to Abnormal, only the abnormal text prints', () => {
  const out = text(patient({}, { exams: { cvs: { state: 'abnormal', normal: 'Heart sounds normal', abnormal: 'Systolic murmur', parts: {} } } }))
  expect(out).toContain('CVS: Systolic murmur')
  expect(out).not.toContain('Heart sounds normal')
})

test('Abnormal with nothing written says so instead of disappearing', () => {
  for (const id of ['cvs', 'neurological']) {
    const p = patient({}, { exams: { [id]: exam('abnormal', ' ', { pupils: ' ' }) } })
    expect(text(p)).toMatch(/(CVS|Neurological): ABNORMAL, NOT DESCRIBED/)
    expect(gaps(p)[0]).toMatch(/^(CVS|Neurological) is abnormal but not described$/)
  }
})

test('Normal with its sentence cleared still prints the choice', () => {
  expect(text(patient({}, { exams: { cvs: exam('normal') } }))).toContain('CVS: normal')
})

test('an extra examination appears only once it is added', () => {
  const trauma = { trauma: exam('abnormal', 'Pelvis tender') }
  expect(text(patient({}, { exams: trauma }))).not.toContain('Pelvis tender')
  expect(text(patient({}, { exams: trauma, addOns: ['trauma'] }))).toContain('Trauma: Pelvis tender')
  expect(text(patient({}, { addOns: ['trauma'] }))).toMatch(/Not examined: .*trauma/)
})

test('text with several lines keeps its line breaks', () => {
  expect(text(patient({ knownCase: 'HTN\r\nDM\n' }))).toContain('K/C/O: HTN\n   DM\n')
})

test('blank fields leave no empty headings behind', () => {
  expect(text(patient())).toBe(`ADMISSION  Bed 4  25/12/2026 6:40 PM
Allergies: NKDA
O/E:
   Not examined: PICCLE, CVS, respiratory, abdomen, neurological, skin`)
})

test('an age that is not in years keeps its unit', () => {
  expect(text(patient({ age: '8 months', sex: 'M' }))).toContain('\n8 months M\n')
})

test('an impossible lab value is left out and listed, a value without agreed limits prints as typed', () => {
  const p = patient({}, { labs: { ph: '735', na: '1380', k: '<2.0', pao2: '90' } })
  expect(text(p)).toContain('   Chem8: K <2.0\n   ABG: PaO2 90 mmHg')
  expect(gaps(p)).toEqual(['Na 1380 is not possible', 'pH 735 is not possible'])
})

test('lists a missing bed label, impossible vital signs, missing litres and an unfinished GCS', () => {
  const p = patient({ bedLabel: '' }, { vitals: { ...blankVitals, takenAt: at(18, 45), pulse: '1180', sbp: '112', oxygen: 'oxygen', grbs: { typed: '5.5', unit: 'mg/dL', was: '' } }, gcs: { eyes: 4 } })
  expect(gaps(p)).toEqual([
    'No bed label', 'BP needs both numbers', 'Pulse 1180 is not possible', 'How many litres of oxygen?',
    'GRBS 5.5 mg/dL is not possible. Did you mean mmol/L?', 'GCS is incomplete',
  ])
  expect(text(p)).not.toMatch(/1180|GCS|GRBS/)
})

test('warns about an ID card or phone number anywhere in the note or the to-dos', () => {
  expect(gaps(patient({}, { history: 'Seen before, card A123456' }))).toEqual(['A123456 looks like an ID card number'])
  expect(gaps(patient({ todos: [{ id: '1', text: 'Call son 7771234', done: false, followUp: '' }] }))).toEqual(['7771234 looks like a phone number'])
  expect(gaps(patient({}, { labs: { k: '4.1' }, history: 'Took 1000000 units, weighs 12345678 g' }))).toEqual(['1000000 looks like a phone number'])
})

const vitals = (h: number, m: number, pulse: string) => ({ ...blankVitals, takenAt: at(h, m), pulse })
/** One patient with an admission at 6:40 PM, as every later note finds it. */
const admitted = (p: Partial<Patient> = {}, n: Partial<Note> = {}) => patient({
  age: '24', sex: 'F', knownCase: 'NKMI', results: [result('urine dip', 'clear'), result('WBC'), result('ultrasound')], ...p,
}, {
  complaint: 'Vomiting and RIF pain', history: 'Moved to RIF.', diagnosis: '?Appendicitis', advice: 'IV fluids\nNBM', vitals: vitals(18, 45, '104'),
  exams: { abdomen: exam('abnormal', 'RIF tenderness, no guarding') }, labs: { na: '138' }, ecg: 'Sinus rhythm', nextReviewAt: at(21, 40), ...n,
})
const next = (p: Patient, type: 'reassessment' | 'discharge', time: number, n: Partial<Note> = {}): Patient => ({ ...p, notes: [...p.notes, { ...carryForward(p, type, time), id: `${type}${p.notes.length}`, ...n }] })

test('a new reassessment starts from the admission, with nothing examined', () => {
  const p = next(admitted(), 'reassessment', at(22, 10))
  expect(text(p)).toBe(`REASSESSMENT  Bed 4  25/12/2026 10:10 PM
Background: 24F, K/C/O NKMI, admitted 6:40 PM with Vomiting and RIF pain
Allergies: NKDA
O:
   Not examined: PICCLE, CVS, respiratory, abdomen, neurological, skin
   Pending: WBC, ultrasound
A: ?Appendicitis`)
  expect(last(p).carried).toEqual(['summary', 'diagnosis'])
  expect(renderNote(p, last(p)).filter(l => l.carried).map(l => l.text.split(':')[0])).toEqual(['Background', 'A'])
})

test('a finished reassessment follows the template, and the admission stays exactly as it was', () => {
  const before = admitted()
  const p = next({ ...before, results: [result('urine dip', 'clear'), result('WBC', '16.2', { valueIn: 'reassessment1' }), result('ultrasound')] }, 'reassessment', at(22, 10), {
    reason: 'tracing after labs', complaint: 'Shoulder tip pain', history: 'Pain worse, vomited x2', vitals: { ...vitals(22, 10, '118'), rr: '22' }, exams: { abdomen: exam('abnormal', 'RIF guarding') }, examChange: 'Guarding is new',
    fluid: 'In 1 L, out 300 mL', labs: { ph: '7.32' }, ecg: 'Sinus tachycardia', progress: 'Worse', diagnosis: '?Perforated appendix', plan: 'Surgical review now\nNBM', nextReviewAt: at(23, 10), earlierIf: 'SBP below 90', carried: [],
  })
  expect(text(p)).toBe(`REASSESSMENT  Bed 4  25/12/2026 10:10 PM
Reason: tracing after labs
Background: 24F, K/C/O NKMI, admitted 6:40 PM with Vomiting and RIF pain
Allergies: NKDA
New complaints: Shoulder tip pain
S: Pain worse, vomited x2
O: Vitals 10:10 PM: HR 118 bpm, RR 22/min
   Trend since 6:45 PM: HR 104 to 118
   Abdomen: RIF guarding
   Not examined: PICCLE, CVS, respiratory, neurological, skin
   What has changed: Guarding is new
   Fluid balance: In 1 L, out 300 mL
   ECG interpretation: Sinus tachycardia
   New results:
      ABG: pH 7.32
      WBC 16.2
   Pending: ultrasound
A: Worse. ?Perforated appendix
P: 1. Surgical review now
   2. NBM
Next review: 11:10 PM
Earlier if: SBP below 90`)
  expect(text(p, p.notes[0])).toBe(text(before))
})

test('new complaints from a reassessment reach the discharge history, and never replace the first complaint', () => {
  const p = next(next(admitted(), 'reassessment', at(20, 30), { complaint: 'Headache', history: 'Pain settled' }), 'discharge', at(23, 20))
  expect(text(p)).toContain('C/O: Vomiting and RIF pain\n- Moved to RIF.\n- 8:30 PM: New complaints: Headache\n- 8:30 PM: Pain settled\n')
})

test('a second reassessment keeps the background as it was edited in the first', () => {
  const p = next(admitted(), 'reassessment', at(20, 0), { summary: '24F, day 1, ?appendicitis' })
  expect(last(next(p, 'reassessment', at(22, 0))).summary).toBe('24F, day 1, ?appendicitis')
})

test('a reassessment for a patient with no admission here prints who it is', () => {
  const p = patient({ age: '61', sex: 'M', knownCase: 'HTN' }, { type: 'reassessment', summary: 'Day 2 of pneumonia', progress: 'Better' })
  expect(text(p)).toBe(`REASSESSMENT  Bed 4  25/12/2026 6:40 PM
61M
K/C/O: HTN
Background: Day 2 of pneumonia
Allergies: NKDA
O:
   Not examined: PICCLE, CVS, respiratory, abdomen, neurological, skin
A: Better`)
  expect(text(next(p, 'discharge', at(22, 0)))).toContain('DISCHARGE')
})

const full = { ...blankVitals, sbp: '105', dbp: '65', pulse: '112', rr: '22', spo2: '95', oxygen: 'room air' as const, temp: { typed: '38.5', unit: '°C' as const, was: '' }, level: 'A' as const }

test('vital signs carry their NEWS2 score, and the trend shows what moved', () => {
  const p = next(admitted({ age: '24' }, { vitals: { ...full, takenAt: at(18, 45), sbp: '120', pulse: '85', rr: '18', spo2: '97', temp: { typed: '98.6', unit: '°F', was: '' } } }), 'reassessment', at(22, 10), { vitals: { ...full, takenAt: at(22, 10) } })
  expect(text(p)).toContain('T 38.5 °C, NEWS2 7 (high)\n   Trend since 6:45 PM: BP 120/65 to 105/65, HR 85 to 112, RR 18 to 22, SpO2 97% to 95%, T 37.0 to 38.5 °C, NEWS2 0 to 7\n')
})

test('NEWS2 is refused, with the reason, when it would mislead', () => {
  const why = (p: Partial<Patient>, v = {}) => { const s = scoreOf(patient({ age: '24', ...p }), { ...full, ...v }); return 'why' in s ? s.why : s.total }
  expect(why({})).toBe(7)
  expect(why({ age: '16' })).toBe(7)
  expect(why({ age: '24 years' })).toBe(7)
  expect(why({ age: '15' })).toBe('Not for patients under 16')
  expect(why({ age: '8 months' })).toBe('Not for patients under 16')
  expect(why({ pregnant: true })).toBe('Not for pregnant patients')
  expect(why({}, { oxygen: 'intubated' })).toBe('Not for intubated patients')
  expect(why({ age: '' }, { level: '', rr: '' })).toBe('Needs age, resp rate, level')
  expect(why({}, { level: '', mind: 'Alert' })).toBe(7)
  expect(why({}, { level: '', mind: 'alert but confused' })).toBe('Needs level')
})

test('NEWS2 reads Fahrenheit, and says when oxygen scale 2 was used', () => {
  expect(scoreOf(patient({ age: '24' }), { ...full, temp: { typed: '100.4', unit: '°F', was: '' } })).toMatchObject({ total: 6 })
  expect(text(patient({ age: '70', scale2: true }, { vitals: { ...full, spo2: '90' } }))).toContain('NEWS2 6 (medium, SpO2 scale 2)')
})

test('PICCLE is the first line of the examination', () => {
  const cvs = { cvs: exam('normal', 'Heart sounds S1 S2 normal') }
  const sentence = exams[0]!.normal
  expect(sentence).toBe('No Pallor, Icterus, Cyanosis, Clubbing, Lymphadenopathy or Edema')
  expect(text(patient({}, { exams: { ...cvs, piccle: exam('normal', sentence, { pallor: 'mild' }) } }))).toContain(`O/E:\n   PICCLE: ${sentence}\n   CVS:`)
  expect(text(patient({}, { exams: { ...cvs, piccle: exam('abnormal', 'Looks unwell', { pallor: 'mild', edema: 'both ankles' }) } }))).toContain('O/E:\n   PICCLE: Pallor mild, Edema both ankles. Looks unwell\n   CVS:')
  expect(text(patient({}, { exams: { piccle: exam('abnormal') } }))).toContain('PICCLE: ABNORMAL, NOT DESCRIBED')
})

test('pregnancy is printed', () => {
  expect(text(patient({ age: '24', sex: 'F', pregnant: true }))).toContain('\n24F, pregnant\n')
})

test('plantar response names each side, or both at once', () => {
  const neuro = (parts: Record<string, string>) => text(patient({}, { exams: { neurological: exam('abnormal', '', parts) } }))
  expect(neuro({ 'plantar-right': 'flexor', 'plantar-left': 'extensor (Babinski sign)' })).toContain('Plantar response: right flexor, left extensor (Babinski sign)')
  expect(neuro({ 'plantar-right': 'flexor', 'plantar-left': 'flexor' })).toContain('Plantar response: flexor on both sides')
  expect(neuro({ brachioradialis: '2+', 'jaw jerk': 'normal', drift: 'positive, upwards' })).toContain('Reflexes: Brachioradialis 2+, Jaw jerk normal\n      Pronator drift: positive, upwards')
})

test('labs print their interpretation, and a venous gas is never called arterial', () => {
  const p = patient({}, { labs: { k: '6.1', 'chem8-text': 'Hyperkalaemia', ph: '7.30', paco2: '50', gas: 'VBG', 'gas-text': 'Respiratory acidosis' } })
  expect(text(p)).toContain(`   Chem8: K 6.1
   Chem8 interpretation: Hyperkalaemia
   VBG: pH 7.30, PvCO2 50 mmHg
   VBG interpretation: Respiratory acidosis`)
  expect(text(p)).not.toMatch(/ABG|PaCO2/)
})

test('a new discharge gathers history, results and treatment from every earlier note', () => {
  const p = next(next({ ...admitted(), results: [result('urine dip', 'clear'), result('WBC', '16.2', { valueIn: 'reassessment1' })] }, 'reassessment', at(20, 30), {
    history: 'Pain settled', vitals: vitals(20, 30, '80'), labs: { na: '140' }, exams: { abdomen: exam('normal', 'Soft') }, diagnosis: 'Left ureteric stone', advice: 'NBM\nIbuprofen', pocus: 'No hydronephrosis',
  }), 'discharge', at(23, 20))
  expect(text(p)).toBe(`DISCHARGE  Bed 4  25/12/2026 11:20 PM
24F
Allergies: NKDA
K/C/O: NKMI
C/O: Vomiting and RIF pain
- Moved to RIF.
- 8:30 PM: Pain settled
POCUS/FAST 8:30 PM: No hydronephrosis
ECG interpretation 6:40 PM: Sinus rhythm
Labs:
   Chem8 6:40 PM: Na 138
   Chem8 8:30 PM: Na 140
   urine dip clear, WBC 16.2
Treatment given: IV fluids
   NBM
   Ibuprofen
Last vitals 8:30 PM: HR 80 bpm
O/E:
   Not examined: PICCLE, CVS, respiratory, abdomen, neurological, skin
Final diagnosis: Left ureteric stone`)
  expect(last(p).carried).toEqual(['complaint', 'history', 'treatment', 'diagnosis'])
})

test('old examination findings never print in a new note, whatever was found', () => {
  const found = Object.fromEntries(exams.map(e => [e.id, exam('abnormal', `finding-${e.id}`, { pupils: 'finding-pupils' })]))
  const p = admitted({}, { exams: found, addOns: exams.filter(e => e.addOn).map(e => e.id), gcs: { eyes: 2, verbal: 2, motor: 4 } })
  for (const type of ['reassessment', 'discharge'] as const) expect(text(next(p, type, at(22, 0)))).not.toMatch(/finding|GCS/)
})

test('a new set of vital signs replaces the last one at discharge', () => {
  expect(text(next(admitted(), 'discharge', at(23, 20), { vitals: vitals(23, 15, '76') }))).toContain('\nVitals 11:15 PM: HR 76 bpm\n')
})

test('a later note keeps the last diagnosis that was written, even if the one before it is blank', () => {
  const p = next(admitted(), 'reassessment', at(20, 0), { diagnosis: '' })
  expect(last(next(p, 'discharge', at(22, 0))).diagnosis).toBe('?Appendicitis')
})

test('blank things are not marked as carried', () => {
  expect(last(next(patient(), 'discharge', at(22, 0))).carried).toEqual([])
})

test('the day is shown when an earlier note is from another day', () => {
  const morning = new Date(2026, 11, 26, 7, 0).getTime()
  expect(text(next(admitted(), 'reassessment', morning))).toContain('admitted 25/12 6:40 PM with')
  expect(text(next(admitted(), 'discharge', morning))).toContain('Last vitals 25/12 6:45 PM: HR 104 bpm')
})

test('loose ends: a discharge says who follows up each pending result, or that nobody does', () => {
  const p = next(admitted({ results: [result('WBC', '', { followUp: 'ward doctor, tonight' }), result('ultrasound')], todos: [
    { id: 'a', text: 'Call surgeon', done: false, followUp: '' }, { id: 'b', text: 'Book clinic', done: false, followUp: 'reception, Monday' }, { id: 'c', text: 'Send bloods', done: true, followUp: '' },
  ] }), 'discharge', at(23, 0), { followUp: 'Surgical clinic, 2 weeks', advice: 'Return if fever' })
  expect(text(p)).toContain(`Pending: WBC, ward doctor, tonight
   ultrasound, NO FOLLOW-UP SET
Still to do: Book clinic, reception, Monday
Advice: Return if fever
Follow-up: Surgical clinic, 2 weeks`)
  expect(findGaps(p, last(p)).filter(g => g.looseEnd).map(g => g.message)).toEqual(['ultrasound is pending with no follow-up', 'To-do still open: Call surgeon'])
  expect(findGaps(p, p.notes[0]!).filter(g => g.looseEnd)).toEqual([])
})

test('the time of a note can be set by hand, and the notes after it use that time', () => {
  const p = admitted({}, { timeSet: at(17, 55) })
  expect(text(p)).toMatch(/^ADMISSION  Bed 4  25\/12\/2026 5:55 PM\n/)
  expect(text(next(p, 'reassessment', at(22, 10)))).toContain('admitted 5:55 PM with')
  const again = next(p, 'reassessment', at(22, 10), { history: 'Pain worse', timeSet: at(21, 30), labs: { na: '140' } })
  expect(last(next(again, 'discharge', at(23, 0))).history).toContain('9:30 PM: Pain worse')
  expect(text(next(again, 'discharge', at(23, 0)))).toContain('Chem8 9:30 PM: Na 140')
})

test('a note changed by hand is what gets printed, copied and checked', () => {
  const p = admitted()
  const n = last(p)
  const mine = toText(fromForm(p, n)).replace('IV fluids', 'IV fluids, call 7771234')
  const changed = { ...n, edits: editsBetween(fromForm(p, n), mine.split('\n')) }
  expect(toText(renderNote(p, changed))).toBe(mine)
  expect(findGaps(p, changed).map(g => g.message)).toContain('7771234 looks like a phone number')
})
