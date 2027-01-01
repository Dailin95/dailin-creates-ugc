/**
 * Dónde vive la sesión. En iPhone, si el teléfono está lleno, `localStorage` acepta lo que se guarda y un momento después
 * lo pierde sin dar error: la app creía que ya habías entrado, pero pedía todo sin tu sesión y salía vacío.
 * Por eso queda también en memoria y en la pestaña (`sessionStorage`), y se usa siempre la más nueva.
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

const SETTLE = 1500;
export const LOST = 'dc:sin-espacio';
function check(k: string) {
  const v = mem.get(k);
  if (v === undefined) return;
  const kept = read('localStorage', k);
  // Otra pestaña pudo guardar una más nueva: eso no es una pérdida.
  if (kept === v || (kept && until(kept) > until(v))) gone.delete(k);
  else {
    gone.set(k, v);
    window.dispatchEvent(new Event(LOST));
  }
}
/** ¿La sesión no quedó guardada en este dispositivo? */
export const unsaved = () => gone.size > 0;
/** Vuelve a intentar guardarla (después de hacer espacio). Dice si quedó. */
export async function saveAgain(): Promise<boolean> {
  for (const k of [...gone.keys()]) if (mem.has(k)) write('localStorage', k, mem.get(k)!);
  await new Promise((r) => setTimeout(r, SETTLE));
  for (const k of [...gone.keys()]) {
    if (!mem.has(k) || read('localStorage', k) === mem.get(k)) gone.delete(k);
  }
  return gone.size === 0;
}

export const sessionStore = {
  getItem(k: string): string | null {
    let best: string | null = null;
    for (const v of [read('localStorage', k), mem.get(k) ?? null, read('sessionStorage', k)]) {
      if (v !== null && (best === null || until(v) > until(best))) best = v;
    }
    if (best !== null) mem.set(k, best);
    return best;
  },
  setItem(k: string, v: string) {
    mem.set(k, v);
    write('localStorage', k, v);
    write('sessionStorage', k, v);
    window.setTimeout(() => check(k), SETTLE);
  },
  removeItem(k: string) {
    mem.delete(k);
    gone.delete(k);
    drop('localStorage', k);
    drop('sessionStorage', k);
  }
};

// Salir en otra pestaña también cierra esta.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.storageArea !== window.localStorage || e.key === null || e.newValue !== null || !mem.has(e.key)) return;
    mem.delete(e.key);
    gone.delete(e.key);
    drop('sessionStorage', e.key);
  });
}
