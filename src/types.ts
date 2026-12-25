export type ExamState = 'not_examined' | 'normal' | 'abnormal'

// Text is kept per state, so changing Normal to Abnormal and back never loses what was typed.
// `parts` holds the separate boxes of an examination that has them, such as Tone UL.
export interface Exam { state: ExamState; normal: string; abnormal: string; parts: Record<string, string> }

export type GcsScore = number | 'NT'
export interface Gcs { eyes?: GcsScore; verbal?: GcsScore; motor?: GcsScore }

// A number with a choice of unit. `was` is what stood here before the unit was switched, so switching back restores it exactly.
export interface Measure<U extends string = string> { typed: string; unit: U; was: string }
export type TempUnit = '°C' | '°F'
export type SugarUnit = 'mg/dL' | 'mmol/L'

// Vital signs are kept exactly as typed; note/vitals.ts decides what is safe to print.
export interface VitalSet {
  takenAt?: number
  sbp: string; dbp: string; pulse: string; rr: string; spo2: string
  oxygen: '' | 'room air' | 'oxygen' | 'intubated'
  litres: string
  temp: Measure<TempUnit>
  grbs: Measure<SugarUnit>
  mind: string
}

export interface Result { id: string; test: string; value: string } // no value = pending
export interface Todo { id: string; text: string; done: boolean }
export type Status = 'active' | 'awaiting_results' | 'referred' | 'ready_to_go'

export interface Note {
  createdAt: number
  receivedIn: string
  receivedBy: string
  complaint: string
  history: string
  pocus: string
  ecg: string
  advice: string // one item per line
  plan: string // one item per line
  exams: Record<string, Exam>
  addOns: string[] // ids of the extra examinations that were added
  gcs: Gcs
  copied?: { text: string; at: number }
}

export interface Patient {
  id: string
  bedLabel: string // 12 characters at most, never a name
  age: string
  sex: '' | 'F' | 'M'
  allergies: string // blank prints NOT RECORDED
  knownCase: string
  problem: string // working diagnosis
  status: Status
  vitals: VitalSet
  labs: Record<string, string>
  results: Result[]
  todos: Todo[]
  nextReviewAt?: number
  note: Note
  expiresAt: number
}
