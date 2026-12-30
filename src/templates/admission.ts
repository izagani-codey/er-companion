import type { Note, NoteType, Patient, VitalSet } from '../types'

type Range = readonly [low: number, high: number]
export interface ExamBox {
  id: string; name: string; hint?: string
  options?: readonly (readonly [value: string, shown: string])[] // one option = a tick box
  suggest?: string[] // offered while typing, but anything can be typed
  // The rest is used by the POCUS scans and the ECG.
  normal?: string; unit?: string; limits?: Range
  says?: string // printed in front of what was typed
  optional?: true // may stay blank without being listed as not assessed
}
export interface ExamPart {
  label: string; boxes: ExamBox[]
  sides?: true // two equal answers print as "on both sides"
  lead?: string; join?: string
  place?: 'in' | 'on the' // the box names are places: "free fluid in RUQ", "lung sliding absent on the left"
}
export interface ExamTemplate { id: string; label: string; inList: string; normal: string; prompts?: string; parts?: ExamPart[]; normalParts?: Record<string, string>; partsOnlyAbnormal?: true; addOn?: true }

const one = (label: string, id: string): ExamPart => ({ label, boxes: [{ id, name: '' }] })
const limbs = (label: string, id: string): ExamPart => ({ label, boxes: [{ id: `${id}-ul`, name: 'UL' }, { id: `${id}-ll`, name: 'LL' }] })
// Answers are saved under the name in small letters, so a capital in a name never loses an old answer.
const several = (label: string, names: (string | [name: string, hint: string])[]): ExamPart => ({ label, boxes: names.map(n => (typeof n === 'string' ? { id: n, name: n } : { id: n[0].toLowerCase(), name: n[0], hint: n[1] })) })

const plantar = [['flexor', 'Flexor (normal in adults, negative Babinski)'], ['extensor (Babinski sign)', 'Extensor (Babinski sign)'], ['indifferent', 'Indifferent or equivocal']] as const
const drift = [['normal', 'Normal'], ['positive', 'Positive'], ['positive, upwards', 'Positive, upwards'], ['positive, lateral', 'Positive, lateral'], ['positive, writhing', 'Positive, writhing'], ['bilateral drift', 'Bilateral drift']] as const

// PICCLE, CVS, respiratory and neurological follow the user's own template (25 Dec 2026).
// The other normal sentences are ours, and the user confirmed them (27 Dec 2026).
export const exams: ExamTemplate[] = [
  {
    id: 'piccle', label: 'PICCLE', inList: 'PICCLE', normal: 'No Pallor, Icterus, Cyanosis, Clubbing, Lymphadenopathy or Edema', partsOnlyAbnormal: true,
    parts: [{ label: '', boxes: ['Pallor', 'Icterus', 'Cyanosis', 'Clubbing', 'Lymphadenopathy', 'Edema'].map(name => ({ id: name.toLowerCase(), name })) }],
  },
  { id: 'cvs', label: 'CVS', inList: 'CVS', normal: 'Heart sounds S1 S2 normal', prompts: 'rate and rhythm, murmurs, JVP, peripheral pulses, capillary refill, oedema' },
  { id: 'respiratory', label: 'Respiratory', inList: 'respiratory', normal: 'B/L EAE with no added sounds', prompts: 'work of breathing, air entry, wheeze, crackles, percussion' },
  { id: 'abdomen', label: 'Abdomen', inList: 'abdomen', normal: 'Soft, not tender. No masses.', prompts: 'tenderness, guarding, rebound, masses, bowel sounds, hernias, scars' },
  {
    id: 'neurological', label: 'Neurological', inList: 'neurological', normal: '', normalParts: { pupils: 'BL equally reactive' },
    parts: [
      one('Pupils', 'pupils'), limbs('Tone', 'tone'), limbs('Power', 'power'),
      several('Reflexes', [
        ['Biceps', 'C5–C6'], ['Brachioradialis', 'C5–C6'], ['Triceps', 'C7 (C6–C8)'], ['Finger flexors', 'C8'],
        ['Jaw jerk', 'cranial nerve V'], ['Knee', 'L2–L4'], ['Ankle', 'S1–S2'],
      ]),
      { label: 'Plantar response', sides: true, boxes: [{ id: 'plantar-right', name: 'right', options: plantar }, { id: 'plantar-left', name: 'left', options: plantar }] },
      one('Sensation', 'sensation'), several('Coordination', ['finger-nose', 'heel-shin']), { label: 'Pronator drift', boxes: [{ id: 'drift', name: '', options: drift }] },
    ],
  },
  { id: 'skin', label: 'Skin', inList: 'skin', normal: 'No rash or wounds.', prompts: 'rash, blanching, wounds, bruising, swelling, temperature' },
  { id: 'trauma', label: 'Trauma', inList: 'trauma', normal: 'No external injury. Spine and pelvis not tender.', prompts: 'airway, C-spine, chest, pelvis, long bones, log roll', addOn: true },
  { id: 'obstetric', label: 'Obstetric', inList: 'obstetric', normal: 'Uterus soft, not tender. No bleeding.', prompts: 'gestation, fundal height, tenderness, contractions, bleeding, fetal heart', addOn: true },
  { id: 'male-genital', label: 'Male genital', inList: 'male genital', normal: 'Testes normal, not tender. No swelling.', prompts: 'swelling, tenderness, lie of testis, cremasteric reflex, discharge', addOn: true },
  { id: 'paediatric', label: 'Paediatric', inList: 'paediatric', normal: 'Active and well hydrated. Ears and throat normal.', prompts: 'activity, hydration, fontanelle, ears, throat, weight', addOn: true },
]

export interface LabField { id: string; name: string; shown?: string; venous?: string; unit?: string; usual?: Range; limits?: Range }

// `usual` ranges are the user's. `limits` catch typing slips. SaO2 and base excess limits are our addition.
// A venous gas prints under its own name, and the arterial ranges are not applied to it.
export const panels: { id: string; label: string; venous?: string; fields: LabField[] }[] = [
  {
    id: 'chem8', label: 'Chem8',
    fields: [
      { id: 'na', name: 'Na', limits: [90, 200] }, { id: 'k', name: 'K' }, { id: 'cl', name: 'Cl', limits: [50, 160] }, { id: 'ca', name: 'Ca' }, { id: 'bun', name: 'BUN' },
      { id: 'crea', name: 'Crea' }, { id: 'glu', name: 'Glu' }, { id: 'tco2', name: 'TCO2' }, { id: 'hct', name: 'Hct' },
    ],
  },
  {
    id: 'gas', label: 'ABG', venous: 'VBG',
    fields: [
      { id: 'ph', name: 'pH', usual: [7.35, 7.45], limits: [6.5, 8] },
      { id: 'paco2', name: 'PaCO2', venous: 'PvCO2', shown: 'PaCO₂', unit: 'mmHg', usual: [35, 45], limits: [8, 150] },
      { id: 'pao2', name: 'PaO2', venous: 'PvO2', shown: 'PaO₂', unit: 'mmHg', usual: [80, 100], limits: [15, 650] },
      { id: 'hco3', name: 'HCO3', shown: 'HCO₃⁻', unit: 'mEq/L', usual: [22, 26], limits: [1, 60] },
      { id: 'sao2', name: 'SaO2', venous: 'SvO2', shown: 'SaO₂', unit: '%', usual: [95, 100], limits: [10, 100] },
      { id: 'be', name: 'BE', shown: 'Base excess', unit: 'mEq/L', usual: [-2, 2], limits: [-40, 40] },
    ],
  },
]

export const blankVitals: VitalSet = {
  sbp: '', dbp: '', pulse: '', rr: '', spo2: '', oxygen: '', litres: '', mind: '', level: '',
  temp: { typed: '', unit: '°C', was: '' }, grbs: { typed: '', unit: 'mg/dL', was: '' },
}

export const HOURS_48 = 48 * 60 * 60 * 1000

export const blankNote = (type: NoteType, createdAt: number): Note => ({
  id: crypto.randomUUID(), type, createdAt, carried: [], summary: '', reason: '', examChange: '', fluid: '', progress: '', earlierIf: '', receivedIn: '', receivedBy: '', complaint: '', history: '', vitals: blankVitals,
  scans: {}, pocus: '', ecgBoxes: {}, ecgRows: {}, ecg: '', labs: {}, treatment: '', diagnosis: '', advice: '', plan: '', exams: {}, addOns: [], gcs: {}, followUp: '', edits: [],
})

export const blankPatient = (now: number): Patient => ({
  id: crypto.randomUUID(), bedLabel: '', age: '', sex: '', pregnant: false, scale2: false, allergies: '', knownCase: '', status: 'active',
  results: [], todos: [], notes: [blankNote('admission', now)], expiresAt: now + HOURS_48,
})
