import type { Note, Patient, VitalSet } from '../types'

// SAMPLE WORDING. Replace with the doctor's own template before anyone relies on it.
export interface ExamTemplate { id: string; label: string; inList: string; normal: string; prompts: string; addOn?: true }

export const exams: ExamTemplate[] = [
  { id: 'cvs', label: 'CVS', inList: 'CVS', normal: 'Heart sounds normal, no murmurs. Pulses present.', prompts: 'rate and rhythm, murmurs, JVP, peripheral pulses, capillary refill, oedema' },
  { id: 'respiratory', label: 'Respiratory', inList: 'respiratory', normal: 'Chest clear, air entry equal.', prompts: 'work of breathing, air entry, wheeze, crackles, percussion' },
  { id: 'abdomen', label: 'Abdomen', inList: 'abdomen', normal: 'Soft, not tender. No masses.', prompts: 'tenderness, guarding, rebound, masses, bowel sounds, hernias, scars' },
  { id: 'neurological', label: 'Neurological', inList: 'neurological', normal: 'Alert and orientated. No focal weakness.', prompts: 'pupils, face, speech, power, sensation, coordination, neck stiffness' },
  { id: 'skin', label: 'Skin', inList: 'skin', normal: 'No rash or wounds.', prompts: 'rash, blanching, wounds, bruising, swelling, temperature' },
  { id: 'trauma', label: 'Trauma', inList: 'trauma', normal: 'No external injury. Spine and pelvis not tender.', prompts: 'airway, C-spine, chest, pelvis, long bones, log roll', addOn: true },
  { id: 'obstetric', label: 'Obstetric', inList: 'obstetric', normal: 'Uterus soft, not tender. No bleeding.', prompts: 'gestation, fundal height, tenderness, contractions, bleeding, fetal heart', addOn: true },
  { id: 'male-genital', label: 'Male genital', inList: 'male genital', normal: 'Testes normal, not tender. No swelling.', prompts: 'swelling, tenderness, lie of testis, cremasteric reflex, discharge', addOn: true },
  { id: 'paediatric', label: 'Paediatric', inList: 'paediatric', normal: 'Active and well hydrated. Ears and throat normal.', prompts: 'activity, hydration, fontanelle, ears, throat, weight', addOn: true },
]

export const blankVitals: VitalSet = { sbp: '', dbp: '', pulse: '', rr: '', spo2: '', temp: '', oxygen: '', mind: '' }

export const blankPatient = (): Patient => ({
  bedLabel: '', age: '', sex: '', allergies: '', background: '', problem: '', vitals: blankVitals, results: [], treatments: [],
})

export const blankNote = (createdAt: number): Note => ({ createdAt, complaint: '', history: '', plan: '', exams: {}, addOns: [], gcs: {} })
