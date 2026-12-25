import type { Patient } from './types'

// Everything stays in this browser profile on this computer.
const db = new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open('er-companion', 1)
  request.onupgradeneeded = () => request.result.createObjectStore('patients', { keyPath: 'id' })
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})
db.catch(() => {}) // each caller reports it

// Tells other open windows of the app which patient changed, so two windows never show different versions.
const windows = new BroadcastChannel('er-companion')
export const onChangeElsewhere = (tell: (id: string) => void) => { windows.onmessage = e => tell(e.data) }

async function read<T>(ask: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const request = ask((await db).transaction('patients').objectStore('patients'))
  return new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) })
}
async function write(id: string, ask: (s: IDBObjectStore) => void): Promise<void> {
  const tx = (await db).transaction('patients', 'readwrite')
  ask(tx.objectStore('patients'))
  await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error) })
  windows.postMessage(id)
}

export const loadAll = () => read<Patient[]>(s => s.getAll())
export const load = (id: string) => read<Patient | undefined>(s => s.get(id))
export const save = (p: Patient) => write(p.id, s => s.put(p))
export const remove = (id: string) => write(id, s => s.delete(id))
