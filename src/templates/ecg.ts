import type { ExamBox, ExamPart, ExamTemplate } from './admission'

// The user's own ECG template (27 Dec 2026), shortened. `limits` only catch typing slips. The user confirmed them, and the QTc limits.
const number = (id: string, says: string, unit: string, limits: [number, number], hint: string): ExamBox => ({ id, name: says, says, unit, limits, hint })

export const ecgFor = ['chest pain', 'syncope', 'palpitations', 'dyspnea', 'overdose']
export const ecgParts: ExamPart[] = [
  { label: 'Rate', boxes: [
    number('rate', 'Rate', 'bpm', [10, 400], ''),
    { id: 'regularity', name: '', options: [['regular', 'Regular'], ['regularly irregular', 'Regularly irregular'], ['irregularly irregular', 'Irregularly irregular']] },
  ] },
  { label: 'Rhythm', boxes: [
    { id: 'rhythm', name: '', suggest: ['normal sinus rhythm', 'sinus tachycardia', 'sinus bradycardia', 'atrial fibrillation'] },
    { id: 'p', name: 'P waves', options: [['normal P waves', 'Normal, 1:1'], ['abnormal P waves', 'Abnormal'], ['no P waves', 'None']] },
  ] },
  { label: 'Axis', boxes: [{ id: 'axis', name: '', options: [['normal axis', 'Normal (−30° to +90°)'], ['left axis deviation', 'Left axis deviation'], ['right axis deviation', 'Right axis deviation']] }] },
  { label: 'Intervals', boxes: [number('pr', 'PR', 'ms', [40, 600], '120–200 ms'), number('qrs', 'QRS', 'ms', [30, 300], 'under 120 ms'), number('qtc', 'QTc', 'ms', [200, 800], 'M <450, F <460')] },
]

const row = (id: string, label: string, inList: string, normal: string, prompts: string): ExamTemplate => ({ id, label, inList, normal, prompts })
export const ecgRows: ExamTemplate[] = [
  row('voltage', 'Voltage and R waves', 'voltage and R waves', 'Normal R wave progression V1–V6, no pathological Q waves, no LVH or RVH by voltage, no low voltage', 'R wave progression, Q waves, LVH, RVH, low voltage'),
  row('st', 'ST segments', 'ST segments', 'Isoelectric in inferior, anterior and lateral leads. No ST elevation, reciprocal depression or diffuse concave elevation with PR depression', 'which leads, reciprocal change, pericarditis. LBBB or paced: modified Sgarbossa criteria'),
  row('t', 'T waves', 'T waves', 'Upright in I, II, V3–V6. No hyperacute T waves, deep symmetrical inversion, Wellens or de Winter pattern', 'which leads, hyperacute, inverted, biphasic (Wellens), de Winter'),
  row('conduction', 'Conduction', 'conduction', 'No AV block, RBBB, LBBB or fascicular block. No ectopy', 'degree of AV block, bundle branch, fascicular, PACs, PVCs'),
  row('strain', 'Inherited and strain', 'inherited and strain', 'No delta wave or short PR (WPW), no coved ST elevation V1–V2 (Brugada), no epsilon waves or T inversion V1–V3 (ARVD), no right heart strain', 'WPW, Brugada, ARVD, S1Q3T3, new incomplete RBBB, T inversion in inferior and anterior leads together'),
  row('sodium', 'Sodium channel', 'sodium channel', 'QRS under 100 ms, no terminal R wave over 3 mm or R/S over 0.7 in aVR', 'QRS width, terminal R wave in aVR, R/S in aVR'),
  row('potassium', 'Potassium and QT', 'potassium and QT', 'QTc under 500 ms, no prominent U waves or flat T waves, no peaked T waves or sine wave', 'QTc, U waves, flat T waves, peaked T waves, sine wave'),
]
/** A typed interval that a row marked normal would contradict: the box, the first value that does, and the rows. */
export const ecgClashes: [box: string, name: string, from: number, row: string][] = [['pr', 'PR', 201, 'conduction'], ['qrs', 'QRS', 120, 'conduction'], ['qrs', 'QRS', 100, 'sodium'], ['qtc', 'QTc', 500, 'potassium']]
export const comparisons = ['Unchanged from the ECG of ', 'New changes as above', 'No prior ECG available']
export const ecgImpressions = ['Normal sinus rhythm, no acute ischemic, arrhythmic, structural or cardiotoxic changes', 'Repeat ECG in 15–30 minutes if symptoms continue']
