export type ExamState = 'not_examined' | 'normal' | 'abnormal'

// Text is kept per state, so changing Normal to Abnormal and back never loses what was typed.
export interface Exam { state: ExamState; normal: string; abnormal: string }

export type GcsScore = number | 'NT'
export interface Gcs { eyes?: GcsScore; verbal?: GcsScore; motor?: GcsScore }

// Vital signs are kept exactly as typed; note/vitals.ts decides what is safe to print.
export interface VitalSet {
  takenAt?: number
  sbp: string; dbp: string; pulse: string; rr: string; spo2: string; temp: string
  oxygen: '' | 'air' | 'on O2'
  mind: '' | 'A' | 'C' | 'V' | 'P' | 'U'
}

export interface Result { id: string; test: string; value: string } // no value = pending
export interface Treatment { id: string; at: number; text: string }

export interface Patient {
  bedLabel: string // 12 characters at most, never a name
  age: string
  sex: '' | 'F' | 'M'
  allergies: string // blank prints NOT RECORDED
  background: string
  problem: string // working diagnosis
  vitals: VitalSet
  results: Result[]
  treatments: Treatment[]
  nextReviewAt?: number
}

export interface Note {
  createdAt: number
  complaint: string
  history: string
  plan: string // one item per line
  exams: Record<string, Exam>
  addOns: string[] // ids of the extra examinations that were added
  gcs: Gcs
}
