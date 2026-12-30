import type { ExamBox, ExamPart } from '../templates/admission'
import { ecgClashes, ecgParts, ecgRows } from '../templates/ecg'
import { scanClashes, scans, titleOf, type ScanTemplate } from '../templates/scans'
import type { Note } from '../types'
import { linesOf, timeOf, when, type Line } from './text'
import { checkNumber } from './vitals'

type Answers = Record<string, string>
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const low = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s) // leaves IVC and CBD alone
const list = (names: string[], word: string) => [names.slice(0, -1).join(', '), names.at(-1)].filter(Boolean).join(` ${word} `)
const typed = (b: ExamBox, a: Answers) => a[b.id]?.trim() ?? ''

export const checkBox = (b: ExamBox, value: string) => (b.limits ? checkNumber(value, b.limits) : value.trim() ? 'ok' : 'blank')
const withUnit = (b: ExamBox, a: Answers) => `${typed(b, a)}${b.unit === '%' ? '%' : b.unit ? ` ${b.unit}` : ''}`
/** What a box adds to the note. Blank or impossible = nothing. */
const say = (b: ExamBox, a: Answers) => (checkBox(b, typed(b, a)) === 'ok' ? `${b.says ? `${b.says} ` : ''}${withUnit(b, a)}` : '')

function partText(part: ExamPart, a: Answers): string {
  const said = part.boxes.map(b => [b.name, say(b, a)] as const).filter(([, text]) => text)
  if (!said.length) return ''
  if (!part.place) return [part.lead, said.map(([, text]) => text).join(part.join ?? ', ')].filter(Boolean).join(' ')
  return [...new Set(said.map(([, text]) => text))].map(text => {
    const names = said.filter(([, t]) => t === text).map(([name]) => name)
    const none = text.startsWith('no ')
    if (part.place === 'in') return `${text} in ${list(names, none ? 'or' : 'and')}`
    return `${text} ${names.length === 2 ? (none ? 'on either side' : 'on both sides') : `on the ${names[0]}`}`
  }).join(', ')
}

function notAssessed(part: ExamPart, a: Answers): string[] {
  const blank = part.boxes.filter(b => !b.optional && !say(b, a))
  if (part.place === 'in') return blank.map(b => b.name)
  if (blank.length === part.boxes.filter(b => !b.optional).length) return blank.length ? [low(part.label)] : []
  return blank.map(b => `${low(part.label)}${part.place ? ' on the' : ''} ${b.name}`.trim())
}

const added = (note: Note) => Object.entries(note.scans).flatMap(([id, answers]) => { const scan = scans.find(s => s.id === id); return scan ? [{ scan, answers }] : [] })
const empty = (scan: ScanTemplate, a: Answers) => !a.impression?.trim() && !a.more?.trim() && scan.parts.every(part => !partText(part, a))

export const scanLines = (note: Note, time = ''): Line[] => added(note).flatMap(({ scan, answers: a }) => {
  const name = `POCUS ${scan.name}${time}`
  if (empty(scan, a)) return [{ text: `${name}: NOT FILLED IN`, missing: true as const }]
  const found = scan.parts.map(part => partText(part, a)).filter(Boolean).map(text => `${cap(text)}.`).join(' ')
  const skipped = scan.procedure ? [] : scan.parts.flatMap(part => notAssessed(part, a))
  const how = [a.operator?.trim() && `Operator ${a.operator.trim()}`, a.probe?.trim() && `${a.probe.trim()} probe`, a.images].filter(Boolean).join(', ')
  return [
    `${name}${a.for?.trim() ? ` (${a.for.trim()})` : ''}: ${found}`.trimEnd(),
    ...linesOf(a.more ?? '').map(l => `   ${l}`),
    ...(skipped.length ? [`   Not assessed: ${skipped.join(', ')}`] : []),
    ...(how ? [`   ${cap(how)}`] : []),
    ...(a.impression?.trim() ? [`   Impression: ${a.impression.trim()}`] : []),
  ].map(text => ({ text }))
})

/** Fills the findings that are still blank with their normal answer. */
export const restNormal = (scan: ScanTemplate, a: Answers): Answers =>
  ({ ...a, ...Object.fromEntries(scan.parts.flatMap(part => part.boxes).filter(b => b.normal && !typed(b, a)).map(b => [b.id, b.normal!])) })

export function ecgLines(note: Note, time = ''): Line[] {
  const { ecgBoxes: a, ecgRows: rows, ecgAt } = note
  const [first, ...rest] = linesOf(note.ecg)
  const interpretation = (label: string, indent: string) => (first ? [`${indent}${label}: ${first}`, ...rest.map(l => `${indent}   ${l}`)] : [])
  const plain = (lines: string[]): Line[] => lines.map(text => ({ text }))
  const looked = ecgRows.filter(r => (rows[r.id]?.state ?? 'not_examined') !== 'not_examined')
  if (ecgAt === undefined && !looked.length && !Object.values(a).some(v => v.trim())) return plain(interpretation(`ECG interpretation${time}`, ''))

  const parts = ecgParts.map(part => ({ part, text: partText(part, a) }))
  const skipped = [...parts.filter(x => !x.text).map(x => low(x.part.label)), ...ecgRows.filter(r => !looked.includes(r)).map(r => r.inList)]
  return [
    ...plain([`ECG${ecgAt === undefined ? time : ` ${when(ecgAt, timeOf(note))}`}${a.for?.trim() ? ` (${a.for.trim()})` : ''}${a.reviewed ? `, ${a.reviewed}` : ''}:`]),
    ...plain(parts.filter(x => x.text).map(x => `   ${cap(x.text)}`)),
    ...looked.flatMap((r): Line[] => {
      const { state, normal, abnormal } = rows[r.id]!
      const [text, ...more] = linesOf(state === 'normal' ? normal : abnormal)
      if (!text && state === 'abnormal') return [{ text: `   ${r.label}: ABNORMAL, NOT DESCRIBED`, missing: true }]
      return plain([`   ${r.label}: ${text ?? 'normal'}`, ...more.map(l => `      ${l}`)])
    }),
    ...plain([
      ...(skipped.length ? [`   Not checked: ${skipped.join(', ')}`] : []),
      ...(a.compared?.trim() ? [`   Compared with before: ${a.compared.trim()}`] : []),
      ...interpretation('Interpretation', '   '),
    ]),
  ]
}

/** Things to check in the POCUS scans and the ECG. */
export function testGaps(note: Note): string[] {
  const impossible = (name: string, b: ExamBox, a: Answers) => (checkBox(b, typed(b, a)) === 'impossible' ? [`${name} ${typed(b, a)} ${b.unit!.split(' ')[0]} is not possible`] : [])
  const ofScans = added(note).flatMap(({ scan, answers: a }) => {
    const name = titleOf(scan)
    if (empty(scan, a) && !scan.parts.some(p => p.boxes.some(b => typed(b, a)))) return [`${name} is added but not filled in`]
    const odd = scan.strict && a.impression?.includes(scan.impressions[0]!) && scan.parts.flatMap(p => p.boxes).find(b => b.normal && typed(b, a) && typed(b, a) !== b.normal)
    return [
      ...scan.parts.flatMap(p => p.boxes.flatMap(b => impossible([p.label, b.name !== b.unit && b.name].filter(Boolean).join(' '), b, a))),
      ...(odd ? [`${name}: "${scan.impressions[0]}" does not fit "${typed(odd, a)}"`] : []),
      ...scanClashes.filter(([id, , , box, value]) => id === scan.id && a[box]?.includes(value)).flatMap(([, sizes, from, , value]) => {
        const b = scan.parts.flatMap(p => p.boxes).find(x => sizes.includes(x.id) && say(x, a) && +typed(x, a) >= from)
        return b ? [`${name}: "${value}" does not fit ${withUnit(b, a)}`] : []
      }),
    ]
  })
  const { ecgBoxes: a, ecgRows: rows } = note
  return [
    ...ofScans,
    ...ecgParts.flatMap(p => p.boxes.flatMap(b => impossible(b.name, b, a))),
    ...ecgRows.filter(r => rows[r.id]?.state === 'abnormal' && !rows[r.id]!.abnormal.trim()).map(r => `ECG, ${r.label}: abnormal but not described`),
    ...ecgClashes.filter(([box, , from, id]) => rows[id]?.state === 'normal' && +(a[box] ?? '') >= from).map(([box, name, , id]) => `${name} is ${a[box]!.trim()} ms, but ${ecgRows.find(r => r.id === id)!.label} is marked normal`),
  ]
}

/** Adds a ready sentence after what is already typed, or takes it out again. */
export function toggleSentence(value: string, sentence: string): string {
  if (value.includes(sentence)) return value.replace(sentence, '').replace('. . ', '. ').replace(/^[.\s]+|[.\s]+$/g, '')
  return value.trim() ? `${value.trim().replace(/\.$/, '')}. ${sentence}` : sentence
}
