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
  level: '' | 'A' | 'C' | 'V' | 'P' | 'U' // consciousness for NEWS2, chosen and never guessed from `mind`
}

// A finding belongs to the note it was typed in, so an older note never changes by itself.
// A test asked for in one note can get its result in a later one. No value = pending.
export interface Result { id: string; test: string; askedIn: string; value: string; valueIn?: string; followUp: string }
export interface Todo { id: string; text: string; done: boolean; followUp: string }
export type Status = 'active' | 'awaiting_results' | 'referred' | 'ready_to_go'

export type NoteType = 'admission' | 'reassessment' | 'discharge'
export type CarriedField = 'summary' | 'complaint' | 'history' | 'treatment' | 'diagnosis'

/** One change made by hand in the finished note. `was` are the form's lines it replaced, `after` and `before` the lines around it. */
export interface Edit { at: number; after?: string; before?: string; was: string[]; now: string[] }

export interface Note {
  id: string
  type: NoteType
  createdAt: number
  timeSet?: number // the time of the note when it was set by hand; read it with timeOf
  carried: CarriedField[] // came from an earlier note and nobody has checked it yet
  summary: string // reassessment: background in one line
  reason: '' | 'routine' | 'asked to review' | 'deterioration' | 'tracing after labs' | 're-evaluation' // reassessment, like the next four
  examChange: string
  fluid: string
  progress: '' | 'Better' | 'Same' | 'Worse'
  earlierIf: string
  receivedIn: string
  receivedBy: string
  complaint: string // reassessment: new complaints
  history: string // reassessment: what happened since last seen
  vitals: VitalSet
  scans: Record<string, Record<string, string>> // the POCUS scans that were added, and the answers to their boxes
  pocus: string // anything else about POCUS
  ecgAt?: number
  ecgBoxes: Record<string, string>
  ecgRows: Record<string, Exam>
  ecg: string // the interpretation
  labs: Record<string, string>
  treatment: string // discharge: everything advised in the earlier notes
  diagnosis: string
  advice: string // one item per line
  plan: string // one item per line
  exams: Record<string, Exam>
  addOns: string[] // ids of the extra examinations that were added
  gcs: Gcs
  nextReviewAt?: number
  followUp: string // discharge
  edits: Edit[]
  copied?: { text: string; at: number }
}

/** A teaching picture the user added to the reference. `image` is a data: address, the only kind the page may show. */
export interface Picture { id: string; title: string; note: string; image: string }

export interface Patient {
  id: string
  bedLabel: string // 12 characters at most, never a name
  age: string
  sex: '' | 'F' | 'M'
  pregnant: boolean
  scale2: boolean // NEWS2 oxygen scale for known CO2 retainers
  allergies: string // blank prints NOT RECORDED
  knownCase: string
  status: Status
  results: Result[]
  todos: Todo[]
  notes: Note[] // oldest first; a patient first seen at a reassessment has no admission
  expiresAt: number
}
