import { expect, test } from 'vitest'
import { cards, findCards } from './reference'

const titles = (query: string) => findCards(query).map(c => c.title)
const card = (title: string) => { const c = cards.find(c => c.title === title); return [c?.title, ...(c?.lines ?? [])].join(' ') }

test('three letters find Murphy’s sign, and it comes first', () => {
  expect(titles('mur')[0]).toBe('Murphy’s sign')
  expect(titles(' MURPHY\'S ')[0]).toBe('Murphy’s sign')
})

test('a condition finds the signs that go with it', () => {
  expect(titles('appendicitis')).toEqual(expect.arrayContaining(['Rovsing’s sign', 'Psoas sign', 'Obturator sign']))
  expect(titles('stroke')).toContain('Facial weakness')
  expect(titles('spleen')).toEqual(expect.arrayContaining(['Kehr’s sign', 'Ballance’s sign']))
})

test('every word has to match, in any order', () => {
  expect(titles('pain shoulder left')).toContain('Kehr’s sign')
  expect(titles('murphy zebra')).toEqual([])
})

test('British and American spellings find the same cards', () => {
  for (const [uk, us] of [['oesophageal', 'esophageal'], ['caecum', 'cecum'], ['haemorrhage', 'hemorrhage'], ['tumour', 'tumor']] as const) {
    expect(titles(us).length).toBeGreaterThan(0)
    expect(titles(uk)).toEqual(titles(us))
  }
})

test('a match in the title comes before a match in the text', () => {
  const found = titles('rigler')
  expect(found[0]).toBe('Rigler’s sign')
  expect(found).toContain('Free air')
})

test('an empty search shows everything, in order', () => {
  expect(findCards('  ')).toEqual(cards)
})

test('every card has a title of its own and something to say', () => {
  expect(new Set(cards.map(c => c.title)).size).toBe(cards.length)
  for (const c of cards) expect(c.lines.length).toBeGreaterThan(0)
})

test('mistakes on the posters were not copied', () => {
  expect(card('Decorticate posture')).toMatch(/above the red nucleus/)
  expect(card('Decorticate posture')).not.toMatch(/cervical|spine/i)
  expect(card('Glasgow Coma Scale')).toMatch(/3 .*does not prove brain death/)
  expect(card('Facial weakness')).toMatch(/Forehead spared.*stroke/)
  expect(card('Kernig’s sign')).toMatch(/does not rule out meningitis/)
})
