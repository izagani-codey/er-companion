import { pictureNotes } from './content/pictureNotes'
import { matches } from './content/reference'
import type { Picture } from './types'

export const titleFrom = (file: string) => file.replace(/\.[^.\s]+$/, '').replace(/\s*\(\d+\)$/, '').trim() || 'Picture'

export const starterNote = (title: string) => Object.entries(pictureNotes).find(([name]) => name.toLowerCase() === title.toLowerCase())?.[1].join('\n') ?? ''

export const findPictures = (query: string, pictures: Picture[]) =>
  pictures.filter(p => matches(query, `${p.title} ${p.note}`)).sort((a, b) => a.title.localeCompare(b.title))

const MAX_PIXELS = 6_000_000 // a phone photo is shrunk to this, a poster stays as it is

const dataUrl = (file: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result as string)
  reader.onerror = () => reject(reader.error)
  reader.readAsDataURL(file)
})

/** Fails when the file is not a picture this browser can open. */
export async function toPicture(file: File): Promise<Picture> {
  const drawn = await createImageBitmap(file)
  const shrink = Math.sqrt(MAX_PIXELS / (drawn.width * drawn.height))
  let image: string
  if (shrink >= 1) image = await dataUrl(file)
  else {
    const canvas = new OffscreenCanvas(Math.round(drawn.width * shrink), Math.round(drawn.height * shrink))
    canvas.getContext('2d')!.drawImage(drawn, 0, 0, canvas.width, canvas.height)
    image = await dataUrl(await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 }))
  }
  drawn.close()
  const title = titleFrom(file.name)
  return { id: crypto.randomUUID(), title, note: starterNote(title), image }
}
