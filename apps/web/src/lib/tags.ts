/** «Mis tags»: los mini tags que Dailin guarda para usarlos en su portafolio y en sus posts.
 *  Viven en `assets/<uid>/estilo/tags.json` y una copia en el dispositivo. Al usar uno se copia: cambiarlo después no mueve lo ya puesto. */
import { downCloud, listCloud, upCloud } from './cloudfiles';
import { DEFAULT_TAGS, readTag, type Tag } from './site';

type Kept = { at: number; tags: Tag[] };
const KEY = 'dc_mis_tags_v1';
const FILE = 'tags.json';
export const MAX_MINE = 60;
export const newId = () => Math.random().toString(36).slice(2, 10);
/** Un tag sin lugar, listo para guardar o copiar. */
export const bare = (t: Tag): Tag => ({ id: t.id, es: t.es, en: t.en, shape: t.shape, bg: t.bg, color: t.color, size: t.size, rot: t.rot });
const starters = (): Tag[] => DEFAULT_TAGS.map(bare);
const parse = (v: string | null): Kept | null => {
  try {
    const x = JSON.parse(v ?? 'null') as Kept | null;
    return x && Array.isArray(x.tags) ? { at: Number(x.at) || 0, tags: x.tags.slice(0, MAX_MINE).map((t, i) => readTag(t, i)) } : null;
  } catch {
    return null;
  }
};
const here = (): Kept | null => {
  try {
    return parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
};
const put = (k: Kept) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(k));
  } catch { /* sin almacenamiento */ }
  window.dispatchEvent(new Event('dc:tags'));
};
const send = (k: Kept) => upCloud(`estilo/${FILE}`, new Blob([JSON.stringify(k)], { type: 'application/json' }));

export const myTags = (): Tag[] => here()?.tags ?? starters();

/** Se pone al día con la nube: gana lo último que se guardó. Si no hay señal, falla sin tocar nada. */
export async function syncTags(): Promise<Tag[]> {
  const mine = here();
  const there = (await listCloud('estilo')).some((f) => f.name === FILE) ? await downCloud(`estilo/${FILE}`) : undefined;
  if (there === null) throw new Error('No pude abrir tus tags. Revisa tu internet y prueba otra vez.');
  const cloud = there ? parse(await there.text()) : null;
  if (cloud && (!mine || cloud.at > mine.at)) put(cloud);
  else if (mine && (!cloud || mine.at > cloud.at)) await send(mine);
  return myTags();
}
let chain: Promise<unknown> = Promise.resolve();
/** Cambia la lista partiendo siempre de lo último, venga del dispositivo que venga. */
export function changeTags(fn: (list: Tag[]) => Tag[]): Promise<void> {
  const next = chain.catch(() => undefined).then(async () => {
    const list = await syncTags();
    const k = { at: Date.now(), tags: fn(list).slice(0, MAX_MINE) };
    put(k);
    await send(k);
  });
  chain = next;
  return next;
}
export const keepTag = (t: Tag) => changeTags((l) => (l.some((x) => x.id === t.id) ? l.map((x) => (x.id === t.id ? bare(t) : x)) : [bare(t), ...l]));
export const dropTag = (id: string) => changeTags((l) => l.filter((x) => x.id !== id));
