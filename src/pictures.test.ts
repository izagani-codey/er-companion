import { expect, test } from 'vitest'
import { findPictures, starterNote, titleFrom } from './pictures'
import type { Picture } from './types'

const names = ['Abdominal signs', 'Abdominal X-ray', 'All neurological signs', 'Chest pain', 'Complete neurological examination', 'Hand nerves', 'Neuro assessment', 'Top 10 neurological signs']
const posters: Picture[] = names.map(title => ({ id: title, title, note: starterNote(title), image: '' }))
const found = (query: string) => findPictures(query, posters).map(p => p.title)

test('the title comes from the file name', () => {
  expect(titleFrom('Chest pain.jpg')).toBe('Chest pain')
  expect(titleFrom('Chest pain (1).JPEG')).toBe('Chest pain')
  expect(titleFrom('X-ray 2.0 notes.png')).toBe('X-ray 2.0 notes')
  expect(titleFrom('.jpg')).toBe('Picture')
})

test('each of the eight posters gets a starting note, whatever the capitals', () => {
  for (const title of names) expect(starterNote(title)).not.toBe('')
  expect(starterNote('CHEST PAIN')).toBe(starterNote('Chest pain'))
})

test('any other picture starts with an empty note', () => {
  expect(starterNote('IMG_2034')).toBe('')
})

test('searching for a sign finds the poster that shows it', () => {
  expect(found('mur')).toEqual(['Abdominal signs'])
  expect(found('brudzinski')).toEqual(expect.arrayContaining(['Top 10 neurological signs', 'Complete neurological examination']))
  expect(found('dissection')).toEqual(['Chest pain'])
  expect(found('zebra')).toEqual([])
})

test('an empty search shows every picture by title', () => {
  expect(findPictures('', [...posters].reverse()).map(p => p.title)).toEqual(names)
})

test('the notes correct the mistakes printed on the posters', () => {
  expect(starterNote('Neuro assessment')).toMatch(/Decorticate.*brain.*not in the cervical spine/)
  expect(starterNote('Neuro assessment')).toMatch(/GCS of 3 does not prove brain death/)
  expect(starterNote('Top 10 neurological signs')).toMatch(/Forehead spared.*stroke/)
  expect(starterNote('Top 10 neurological signs')).toMatch(/Bell’s sign.*wrong name/)
  expect(starterNote('All neurological signs')).toMatch(/too blurry/)
})
