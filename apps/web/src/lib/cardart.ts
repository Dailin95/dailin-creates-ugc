/**
 * Card Studio (`public/tarjetas/`) es una app aparte. Sus diseños son productos de Dailin y el repo es público:
 * viven en `assets/<uid>/tarjetas/` y aquí se copian al dispositivo, donde `tarjetas/sw.js` los entrega.
 */
import { listCloud, upCloud, downCloud } from './cloudfiles';
import { ART } from './cardlist';
import { isZip, openZip } from './pack';

const DIR = 'tarjetas';
const CACHE = 'tarjetas-arte';
const STAMPS = 'dc_tarjetas_v1';
export const BASE = `${import.meta.env.BASE_URL}tarjetas/`;

const urlOf = (file: string) => `${BASE}img/${file.replace('__', '/')}`;
export const supported = () => 'serviceWorker' in navigator && 'caches' in window;

/** De seis en seis; se detiene en el primer error. */
async function each<T>(list: T[], fn: (x: T) => Promise<void>, step: (n: number) => void): Promise<void> {
  let at = 0;
  let done = 0;
  const work = async () => {
    while (at < list.length) {
      await fn(list[at++]);
      step(++done);
    }
  };
  await Promise.all(Array.from({ length: 6 }, work));
}

/** Los diseños que faltan en tu cuenta. */
export async function missingArt(): Promise<string[]> {
  const have = new Set((await listCloud(DIR)).map((x) => x.name));
  return ART.filter((f) => !have.has(f));
}

/** Sube los diseños del .zip o las imágenes sueltas. Lo que no es de Card Studio no entra. */
export async function uploadArt(files: File[], step: (n: number, of: number) => void): Promise<number> {
  const known = new Set(ART);
  const found = new Map<string, () => Promise<Blob>>();
  for (const f of files) {
    if (isZip(f)) for (const x of await openZip(f)) { if (known.has(x.name)) found.set(x.name, x.get); }
    else if (known.has(f.name)) found.set(f.name, async () => f);
  }
  if (!found.size) throw new Error('Ese archivo no trae los diseños de Card Studio. Escoge «disenos-tarjetas.zip».');
  const list = [...found];
  await each(list, async ([name, get]) => upCloud(`${DIR}/${name}`, new Blob([await get()], { type: 'image/webp' })), (n) => step(n, list.length));
  return list.length;
}

/** Copia al dispositivo solo lo que falta o cambió y deja lista la app. */
export async function prepareArt(step: (n: number, of: number) => void): Promise<void> {
  const cloud = new Map((await listCloud(DIR)).map((x) => [x.name, x.stamp]));
  const cache = await caches.open(CACHE);
  let had: Record<string, string> = {};
  try {
    had = JSON.parse(localStorage.getItem(STAMPS) ?? '{}') as typeof had;
  } catch { /* se bajan otra vez */ }
  const need: string[] = [];
  for (const f of ART) if (had[f] !== cloud.get(f) || !(await cache.match(urlOf(f)))) need.push(f);
  try {
    await each(need, async (f) => {
      const blob = await downCloud(`${DIR}/${f}`);
      if (!blob) throw new Error('No pude bajar tus diseños. Revisa tu internet y prueba otra vez.');
      await cache.put(urlOf(f), new Response(blob, { headers: { 'content-type': 'image/webp' } }));
      had[f] = cloud.get(f) ?? '';
    }, (n) => step(n, need.length));
  } finally {
    try {
      localStorage.setItem(STAMPS, JSON.stringify(had));
    } catch { /* sin almacenamiento */ }
  }
  const reg = await navigator.serviceWorker.register(`${BASE}sw.js`, { scope: BASE });
  if (reg.active) return;
  const sw = reg.installing ?? reg.waiting;
  await new Promise<void>((ok, no) => {
    const fail = () => no(new Error('No pude preparar Card Studio en este dispositivo. Revisa tu internet y prueba otra vez.'));
    const look = () => {
      if (reg.active) ok();
      else if (sw?.state === 'redundant') fail();
    };
    sw?.addEventListener('statechange', look);
    window.setTimeout(() => (reg.active ? ok() : fail()), 30_000);
    look();
  });
}
