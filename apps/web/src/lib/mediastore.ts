/** Almacén local de tus archivos (fotos, fondos, elementos, letras y voz) en este dispositivo. */
const DB = 'dc_studio_media';
const STORE = 'files';

export type StoredKind = 'img' | 'font' | 'voice' | 'el' | 'sticker' | 'design';
export type StoredFile = { id: string; kind: StoredKind; name: string; blob: Blob; at: number };

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((res, rej) => {
        const req = fn(db.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => res(req.result);
        req.onerror = () => rej(req.error);
      })
  );
}

export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export async function putFile(kind: StoredKind, name: string, blob: Blob, id = uid()): Promise<StoredFile> {
  const f: StoredFile = { id, kind, name, blob, at: Date.now() };
  await run('readwrite', (s) => s.put(f));
  return f;
}

export async function getFile(id: string): Promise<StoredFile | undefined> {
  return run<StoredFile | undefined>('readonly', (s) => s.get(id) as IDBRequest<StoredFile | undefined>);
}

export async function listFiles(kind: StoredKind): Promise<StoredFile[]> {
  const all = await run<StoredFile[]>('readonly', (s) => s.getAll() as IDBRequest<StoredFile[]>);
  return all.filter((f) => f.kind === kind).sort((a, b) => b.at - a.at);
}

export async function deleteFile(id: string): Promise<void> {
  await run('readwrite', (s) => s.delete(id));
}
