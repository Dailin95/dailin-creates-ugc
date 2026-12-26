/** Almacén local de tus archivos (fotos, fondos, elementos, letras y voz) en este dispositivo. */
const DB = 'dc_studio_media';
const STORE = 'files';

export type StoredKind = 'board' | 'img' | 'font' | 'voice' | 'el' | 'sticker' | 'design';
export type StoredFile = { id: string; kind: StoredKind; name: string; blob: Blob; at: number };

/** Una sola conexión para todo: abrir una por archivo deja cientos abiertas, y el iPad se atasca. */
let conn: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  conn ??= connect().then(
    (db) => {
      db.onclose = () => { conn = null; };
      db.onversionchange = () => { db.close(); conn = null; };
      return db;
    },
    (e) => {
      conn = null;
      throw e;
    }
  );
  return conn;
}
function connect(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>, again = true): Promise<T> {
  const db = await open();
  let tx: IDBTransaction;
  try {
    tx = db.transaction(STORE, mode);
  } catch (e) {
    // iOS cierra la conexión cuando la app pasa a segundo plano: se abre otra.
    if (!again) throw e;
    conn = null;
    return run(mode, fn, false);
  }
  return new Promise<T>((res, rej) => {
    const req = fn(tx.objectStore(STORE));
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
    tx.onabort = () => rej(tx.error ?? new Error('No se pudo leer este dispositivo.'));
  });
}

export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export async function putFile(kind: StoredKind, name: string, blob: Blob, id = uid(), at = Date.now()): Promise<StoredFile> {
  const f: StoredFile = { id, kind, name, blob, at };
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
