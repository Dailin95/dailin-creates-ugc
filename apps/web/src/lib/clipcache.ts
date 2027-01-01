/**
 * Clips que ya bajaste de Drive, guardados en este dispositivo: abrir un montaje otra vez no los vuelve a bajar.
 * Tiene tope de espacio y suelta primero lo que hace más tiempo no usas. Los originales siguen en Drive.
 */
import { connectDrive, downloadDriveBlob, driveConnected, restoreDrive } from './drive';

const DB = 'dc_clips';
type Meta = { id: string; size: number; at: number };

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('meta', { keyPath: 'id' });
      r.result.createObjectStore('blobs');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (meta: IDBObjectStore, blobs: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  try {
    return await new Promise<T | undefined>((res, rej) => {
      const t = db.transaction(['meta', 'blobs'], mode);
      const req = fn(t.objectStore('meta'), t.objectStore('blobs'));
      t.oncomplete = () => res(req ? req.result : undefined);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  } finally {
    db.close();
  }
}

/** Espacio que puede ocupar: hasta 1 GB y nunca más de la quinta parte de lo que da el dispositivo. Con 3 GB, un iPhone lleno borraba también la sesión. */
async function limit(): Promise<number> {
  const max = 1024 ** 3;
  try {
    const q = (await navigator.storage?.estimate?.())?.quota;
    return q ? Math.min(max, q / 5) : max / 3;
  } catch {
    return max / 3;
  }
}

export async function putClip(id: string, blob: Blob): Promise<void> {
  if (id.startsWith('local-')) return; // ya vive en este dispositivo (edición que se vende)
  try {
    // Pide al navegador que no borre lo de esta app cuando falte espacio.
    void navigator.storage?.persist?.().catch(() => false);
    const max = await limit();
    if (blob.size > max) return;
    const all = ((await tx<Meta[]>('readonly', (m) => m.getAll() as IDBRequest<Meta[]>)) ?? []).filter((x) => x.id !== id).sort((a, b) => a.at - b.at);
    let used = all.reduce((a, x) => a + x.size, 0) + blob.size;
    const drop: string[] = [];
    while (used > max && all.length) {
      const x = all.shift()!;
      used -= x.size;
      drop.push(x.id);
    }
    await tx('readwrite', (m, b) => {
      for (const d of drop) {
        m.delete(d);
        b.delete(d);
      }
      m.put({ id, size: blob.size, at: Date.now() } satisfies Meta);
      b.put(blob, id);
    });
  } catch {
    /* sin espacio: se sigue usando desde Drive */
  }
}

/** Suelta todas las copias para hacer espacio. Los originales siguen en la nube. */
export async function dropClips(): Promise<void> {
  await tx('readwrite', (m, b) => { m.clear(); b.clear(); }).catch(() => undefined);
}

export async function cached(id: string): Promise<Blob | null> {
  try {
    const b = await tx<Blob>('readonly', (_m, blobs) => blobs.get(id) as IDBRequest<Blob>);
    if (!b || !b.size) return null;
    void tx('readwrite', (m) => void m.put({ id, size: b.size, at: Date.now() } satisfies Meta)).catch(() => undefined);
    return b;
  } catch {
    return null;
  }
}

export const NEEDS_DRIVE = 'Falta reconectar tu Drive.';
/** `ask` = puede abrir la ventana de Google (solo desde un toque). Sin eso, se reconecta en silencio o avisa. */
let linking: Promise<boolean> | null = null;
export async function ensureDrive(ask = true): Promise<void> {
  if (driveConnected()) return;
  linking ??= restoreDrive().finally(() => { linking = null; });
  if (await linking) return;
  if (!ask) throw new Error(NEEDS_DRIVE);
  await connectDrive();
}

const busy = new Map<string, Promise<Blob>>();
/** El clip: del dispositivo si ya estaba; si no, de Drive (y se guarda para la próxima). */
export function getClip(id: string, type = 'video/mp4', ask = true): Promise<Blob> {
  const now = busy.get(id);
  if (now) return now;
  const job = (async () => {
    const had = await cached(id);
    if (had) return had;
    await ensureDrive(ask);
    const got = await downloadDriveBlob(id);
    const blob = got.slice(0, got.size, type);
    await putClip(id, blob);
    return blob;
  })().finally(() => busy.delete(id));
  busy.set(id, job);
  return job;
}

/** Hace varias cosas a la vez, de `n` en `n`, y devuelve los resultados en orden. */
export async function inPool<T, R>(list: T[], n: number, work: (x: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(list.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => {
    while (next < list.length) {
      const i = next++;
      out[i] = await work(list[i], i);
    }
  }));
  return out;
}
