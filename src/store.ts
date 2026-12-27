import type { Patient, Picture } from './types'

/** One kind of thing in a database of its own, so adding pictures never touched the patients. Everything stays in this browser profile. */
function table<T extends { id: string }>(database: string, name: string) {
  const db = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(database, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(name, { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  db.catch(() => {}) // each caller reports it

  async function read<R>(ask: (s: IDBObjectStore) => IDBRequest<R>): Promise<R> {
    const request = ask((await db).transaction(name).objectStore(name))
    return new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) })
  }
  async function write(ask: (s: IDBObjectStore) => void): Promise<void> {
    const tx = (await db).transaction(name, 'readwrite')
    ask(tx.objectStore(name))
    await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error) })
  }
  return {
    all: () => read<T[]>(s => s.getAll()),
    get: (id: string) => read<T | undefined>(s => s.get(id)),
    put: (thing: T) => write(s => s.put(thing)),
    delete: (id: string) => write(s => s.delete(id)),
  }
}

const patients = table<Patient>('er-companion', 'patients')
export const pictures = table<Picture>('er-companion-pictures', 'pictures')

// Tells other open windows of the app which patient changed, so two windows never show different versions.
const windows = new BroadcastChannel('er-companion')
export const onChangeElsewhere = (tell: (id: string) => void) => { windows.onmessage = e => tell(e.data) }

export const loadAll = patients.all
export const load = patients.get
export const save = async (p: Patient) => { await patients.put(p); windows.postMessage(p.id) }
export const remove = async (id: string) => { await patients.delete(id); windows.postMessage(id) }
