import type { Note, NoteType, Patient, VitalSet } from '../types'

export interface ExamPart { label: string; boxes: { id: string; name: string }[] }
export interface ExamTemplate { id: string; label: string; inList: string; normal: string; prompts?: string; parts?: ExamPart[]; normalParts?: Record<string, string>; addOn?: true }

const one = (label: string, id: string): ExamPart => ({ label, boxes: [{ id, name: '' }] })
const limbs = (label: string, id: string): ExamPart => ({ label, boxes: [{ id: `${id}-ul`, name: 'UL' }, { id: `${id}-ll`, name: 'LL' }] })
const several = (label: string, names: string[]): ExamPart => ({ label, boxes: names.map(name => ({ id: name, name })) })

// CVS, respiratory and neurological follow the user's own template (25 Dec 2026).
// The rest is SAMPLE WORDING until the user replaces it.
export const exams: ExamTemplate[] = [
  { id: 'cvs', label: 'CVS', inList: 'CVS', normal: 'Heart sounds S1 S2 normal', prompts: 'rate and rhythm, murmurs, JVP, peripheral pulses, capillary refill, oedema' },
  { id: 'respiratory', label: 'Respiratory', inList: 'respiratory', normal: 'B/L EAE with no added sounds', prompts: 'work of breathing, air entry, wheeze, crackles, percussion' },
  { id: 'abdomen', label: 'Abdomen', inList: 'abdomen', normal: 'Soft, not tender. No masses.', prompts: 'tenderness, guarding, rebound, masses, bowel sounds, hernias, scars' },
  {
    id: 'neurological', label: 'Neurological', inList: 'neurological', normal: '', normalParts: { pupils: 'BL equally reactive' },
    parts: [
      one('Pupils', 'pupils'), limbs('Tone', 'tone'), limbs('Power', 'power'),
      several('Reflexes', ['biceps', 'triceps', 'supinator', 'knee', 'ankle']), one('Plantar response', 'plantar'), one('Sensation', 'sensation'),
      several('Coordination', ['finger-nose', 'heel-shin']), one('Babinski', 'babinski'), one('Pronator drift', 'drift'),
    ],
  },
  { id: 'skin', label: 'Skin', inList: 'skin', normal: 'No rash or wounds.', prompts: 'rash, blanching, wounds, bruising, swelling, temperature' },
  { id: 'trauma', label: 'Trauma', inList: 'trauma', normal: 'No external injury. Spine and pelvis not tender.', prompts: 'airway, C-spine, chest, pelvis, long bones, log roll', addOn: true },
  { id: 'obstetric', label: 'Obstetric', inList: 'obstetric', normal: 'Uterus soft, not tender. No bleeding.', prompts: 'gestation, fundal height, tenderness, contractions, bleeding, fetal heart', addOn: true },
  { id: 'male-genital', label: 'Male genital', inList: 'male genital', normal: 'Testes normal, not tender. No swelling.', prompts: 'swelling, tenderness, lie of testis, cremasteric reflex, discharge', addOn: true },
  { id: 'paediatric', label: 'Paediatric', inList: 'paediatric', normal: 'Active and well hydrated. Ears and throat normal.', prompts: 'activity, hydration, fontanelle, ears, throat, weight', addOn: true },
]

type Range = readonly [low: number, high: number]
export interface LabField { id: string; name: string; shown?: string; unit?: string; usual?: Range; limits?: Range }

// `usual` ranges are the user's. `limits` catch typing slips. SaO2 and base excess limits are our addition.
export const panels: { label: string; fields: LabField[] }[] = [
  {
    label: 'Chem8',
    fields: [
      { id: 'na', name: 'Na', limits: [90, 200] }, { id: 'k', name: 'K' }, { id: 'cl', name: 'Cl', limits: [50, 160] }, { id: 'ca', name: 'Ca' }, { id: 'bun', name: 'BUN' },
      { id: 'crea', name: 'Crea' }, { id: 'glu', name: 'Glu' }, { id: 'tco2', name: 'TCO2' }, { id: 'hct', name: 'Hct' },
    ],
  },
  {
    label: 'ABG',
    fields: [
      { id: 'ph', name: 'pH', usual: [7.35, 7.45], limits: [6.5, 8] },
      { id: 'paco2', name: 'PaCO2', shown: 'PaCO₂', unit: 'mmHg', usual: [35, 45], limits: [8, 150] },
      { id: 'pao2', name: 'PaO2', shown: 'PaO₂', unit: 'mmHg', usual: [80, 100], limits: [15, 650] },
      { id: 'hco3', name: 'HCO3', shown: 'HCO₃⁻', unit: 'mEq/L', usual: [22, 26], limits: [1, 60] },
      { id: 'sao2', name: 'SaO2', shown: 'SaO₂', unit: '%', usual: [95, 100], limits: [10, 100] },
      { id: 'be', name: 'BE', shown: 'Base excess', unit: 'mEq/L', usual: [-2, 2], limits: [-40, 40] },
    ],
  },
]

export const blankVitals: VitalSet = {
  sbp: '', dbp: '', pulse: '', rr: '', spo2: '', oxygen: '', litres: '', mind: '',
  temp: { typed: '', unit: '°C', was: '' }, grbs: { typed: '', unit: 'mg/dL', was: '' },
}

export const HOURS_48 = 48 * 60 * 60 * 1000

export const blankNote = (type: NoteType, createdAt: number): Note => ({
  id: crypto.randomUUID(), type, createdAt, carried: [], summary: '', receivedIn: '', receivedBy: '', complaint: '', history: '', vitals: blankVitals,
  pocus: '', ecg: '', labs: {}, treatment: '', diagnosis: '', advice: '', plan: '', exams: {}, addOns: [], gcs: {}, followUp: '',
})

export const blankPatient = (now: number): Patient => ({
  id: crypto.randomUUID(), bedLabel: '', age: '', sex: '', allergies: '', knownCase: '', status: 'active',
  results: [], todos: [], notes: [blankNote('admission', now)], expiresAt: now + HOURS_48,
})
