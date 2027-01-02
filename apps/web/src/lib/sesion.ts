/**
 * Dónde vive la sesión. En iPhone, si el teléfono está lleno, `localStorage` acepta lo que se guarda y un momento después
 * lo pierde sin dar error: la app creía que ya habías entrado, pero pedía todo sin tu sesión y salía vacío.
 * Por eso queda también en memoria, en la pestaña (`sessionStorage`) y en una base aparte del dispositivo (IndexedDB), que sigue ahí
 * al cerrar la app. Se usa siempre la más nueva, y salir las borra todas.
 */
const mem = new Map<string, string>();
const gone = new Map<string, string>(); // lo que no se pudo guardar en el dispositivo
type Box = 'localStorage' | 'sessionStorage';
const read = (b: Box, k: string): string | null => { try { return window[b].getItem(k); } catch { return null; } };
const write = (b: Box, k: string, v: string) => { try { window[b].setItem(k, v); } catch { /* sin espacio */ } };
const drop = (b: Box, k: string) => { try { window[b].removeItem(k); } catch { /* sin almacenamiento */ } };
const until = (v: string): number => {
  try { return Number((JSON.parse(v) as { expires_at?: number } | null)?.expires_at ?? 0); } catch { return 0; }
};

const DB = 'dc_sesion';
/** La copia que aguanta cerrar la app. Si el dispositivo no contesta en 2 segundos, se sigue sin ella. */
function box<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const job = new Promise<T | undefined>((ok) => {
    try {
      const q = indexedDB.open(DB, 1);
      q.onupgradeneeded = () => { q.result.createObjectStore('s'); };
      q.onerror = () => ok(undefined);
      q.onsuccess = () => {
        try {
          const t = q.result.transaction('s', mode);
          const x = fn(t.objectStore('s'));
          t.oncomplete = () => { q.result.close(); ok(x.result); };
          t.onerror = t.onabort = () => { q.result.close(); ok(undefined); };
        } catch { ok(undefined); }
      };
    } catch { ok(undefined); }
  });
  return Promise.race([job, new Promise<undefined>((ok) => setTimeout(() => ok(undefined), 2000))]);
}
const readBox = async (k: string): Promise<string | null> => ((await box('readonly', (s) => s.get(k) as IDBRequest<string | undefined>)) ?? null);

const SETTLE = 1500;
export const LOST = 'dc:sin-espacio';
async function check(k: string) {
  const v = mem.get(k);
  if (v === undefined) return;
  const kept = read('localStorage', k);
  // Otra pestaña pudo guardar una más nueva: eso no es una pérdida.
  if (kept === v || (kept && until(kept) > until(v))) gone.delete(k);
  else if ((await readBox(k)) === v) gone.delete(k); // no quedó en un lado, pero sí en el otro
  else if (mem.get(k) === v) {
    gone.set(k, v);
    window.dispatchEvent(new Event(LOST));
  }
}
/** ¿La sesión no quedó guardada en este dispositivo? */
export const unsaved = () => gone.size > 0;
/** Vuelve a intentar guardarla (después de hacer espacio). Dice si quedó. */
export async function saveAgain(): Promise<boolean> {
  for (const k of [...gone.keys()]) {
    const v = mem.get(k);
    if (v === undefined) continue;
    write('localStorage', k, v);
    await box('readwrite', (s) => s.put(v, k));
  }
  await new Promise((r) => setTimeout(r, SETTLE));
  for (const k of [...gone.keys()]) {
    if (!mem.has(k) || read('localStorage', k) === mem.get(k) || (await readBox(k)) === mem.get(k)) gone.delete(k);
  }
  return gone.size === 0;
}

const forget = (k: string) => {
  mem.delete(k);
  gone.delete(k);
  drop('sessionStorage', k);
};
// Salir en otra pestaña también cierra esta. No se usa el aviso `storage`: un teléfono que pierde lo guardado parecería una salida.
const out = typeof window !== 'undefined' && 'BroadcastChannel' in window ? new BroadcastChannel('dc-salir') : null;
if (out) out.onmessage = (e: MessageEvent<string>) => forget(e.data);

export const sessionStore = {
  async getItem(k: string): Promise<string | null> {
    let best: string | null = null;
    for (const v of [read('localStorage', k), mem.get(k) ?? null, read('sessionStorage', k)]) {
      if (v !== null && (best === null || until(v) > until(best))) best = v;
    }
    if (best === null) {
      best = await readBox(k);
      if (best !== null) write('localStorage', k, best);
    }
    if (best !== null) mem.set(k, best);
    return best;
  },
  async setItem(k: string, v: string): Promise<void> {
    mem.set(k, v);
    write('localStorage', k, v);
    write('sessionStorage', k, v);
    window.setTimeout(() => void check(k), SETTLE);
    await box('readwrite', (s) => s.put(v, k));
  },
  async removeItem(k: string): Promise<void> {
    forget(k);
    drop('localStorage', k);
    out?.postMessage(k);
    await box('readwrite', (s) => s.delete(k));
  }
};
