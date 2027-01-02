/** Tablero de tomas: las fotos de referencia de lo que se va a grabar, una por toma.
 *  Los tableros viven en `assets/<uid>/tableros/tableros.json` y sus fotos al lado; hay copia en el dispositivo para grabar sin señal.
 *  Si dos dispositivos cambian cosas, gana lo último de cada tablero. */
import { downCloud, dropCloud, fitImage, listCloud, upCloud } from './cloudfiles';
import { deleteFile, getFile, putFile, uid } from './mediastore';
import type { Take } from './record';
import { supabase } from './supabase';
import { applyDrop, followDays, merge, onlyBoards, parseBoards, type Board } from './tomas';

const DIR = 'tableros';
const FILE = 'tableros.json';
const KEY = 'dc_tableros_v1';
export const BOARDS = 'dc:tableros';

// ---------- Guardar ----------
let mem: Board[] | null = null;
function all(): Board[] {
  if (mem) return mem;
  try {
    mem = parseBoards(localStorage.getItem(KEY));
  } catch {
    mem = [];
  }
  return mem;
}
function put(l: Board[]) {
  mem = l;
  try {
    localStorage.setItem(KEY, JSON.stringify(l));
  } catch { /* sin espacio: sigue en pantalla y se sube */ }
  window.dispatchEvent(new Event(BOARDS));
}
export const boards = () => all().filter((b) => !b.gone);

let saved = true;
/** ¿Está todo subido? */
export const isSaved = () => saved;
const flag = (v: boolean) => {
  if (saved === v) return;
  saved = v;
  window.dispatchEvent(new Event(BOARDS));
};
let timer = 0;
const later = () => {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => void syncBoards().catch(() => undefined), 700);
};
const touch = (b: Board, old?: Board): Board => ({ ...b, at: Math.max(Date.now(), (old?.at ?? 0) + 1) });
export function addBoard(b: Board) {
  put(merge(all(), [touch(b)]));
  later();
}
export function changeBoard(id: string, fn: (b: Board) => Board) {
  put(all().map((b) => (b.id === id ? touch(fn(b), b) : b)));
  later();
}
export const dropBoard = (id: string) => changeBoard(id, (b) => ({ ...b, rows: [], gone: true }));
/** Pone los tableros al día con el calendario. Primero baja lo de la nube, para no mover una copia vieja. */
export async function followCalendar(takes: Take[]): Promise<boolean> {
  await syncBoards();
  const old = new Map(all().map((b) => [b.id, b]));
  const moved = followDays(all(), takes).map((b) => touch(b, old.get(b.id)));
  if (!moved.length) return false;
  put(merge(all(), moved));
  later();
  return true;
}

const toBlob = (url: string): Blob => {
  const [head, b64] = url.split(',');
  return new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: /^data:([^;]+)/.exec(head)?.[1] ?? 'image/webp' });
};
type DropRow = { id: string; boards: unknown; retire: string[] | null; pics: Record<string, string> | null };
/** Tableros que llegaron armados (`shot_drops`). La fila se borra al final: si se corta el internet, la próxima vez sigue donde iba. */
export async function takeDrops(onStart: () => void): Promise<boolean> {
  const { data: list, error } = await supabase.from('shot_drops').select('id').order('created_at');
  if (error || !list?.length) return false;
  onStart();
  for (const { id } of list as { id: string }[]) {
    const { data, error: bad } = await supabase.from('shot_drops').select('id,boards,retire,pics').eq('id', id).single();
    if (bad) throw new Error(bad.message);
    const d = data as DropRow;
    await syncBoards();
    const there = new Set((await listCloud(DIR)).map((f) => f.name));
    const todo = Object.entries(d.pics ?? {});
    // Directo a la nube: no depende de que el teléfono tenga espacio.
    const work = async () => {
      for (let x = todo.shift(); x; x = todo.shift()) {
        const blob = toBlob(x[1]);
        if (!there.has(x[0])) await upCloud(`${DIR}/${x[0]}`, blob);
        await putFile('board', x[0], blob, x[0]).catch(() => undefined);
      }
    };
    await Promise.all([1, 2, 3, 4, 5].map(work));
    const old = new Map(all().map((b) => [b.id, b]));
    put(merge(all(), applyDrop(all(), { boards: onlyBoards(d.boards), retire: d.retire ?? [] }).map((b) => touch(b, old.get(b.id)))));
    await syncBoards();
    const { error: kept } = await supabase.from('shot_drops').delete().eq('id', id);
    if (kept) throw new Error(kept.message);
  }
  return true;
}

const pics = (l: Board[]) => new Set(l.flatMap((b) => b.rows.flatMap((r) => r.cells.flatMap((c) => (c.img ? [c.img] : [])))));
const DAY = 86_400_000;
let chain: Promise<unknown> = Promise.resolve();
export function syncBoards(): Promise<void> {
  const next = chain.catch(() => undefined).then(run);
  chain = next;
  return next.then(() => flag(true), (e: Error) => {
    flag(false);
    throw e;
  });
}
async function run() {
  const files = await listCloud(DIR);
  let cloud: Board[] = [];
  if (files.some((f) => f.name === FILE)) {
    const blob = await downCloud(`${DIR}/${FILE}`);
    if (!blob) throw new Error('No pude abrir tus tableros.');
    cloud = parseBoards(await blob.text());
  }
  const both = merge(all(), cloud);
  const text = JSON.stringify(both);
  if (text !== JSON.stringify(all())) put(both);
  if (text !== JSON.stringify(cloud) && both.length) await upCloud(`${DIR}/${FILE}`, new Blob([text], { type: 'application/json' }));
  // Primero la lista y después las fotos: una foto sin lista de hace más de un día ya no la usa nadie.
  const used = pics(both);
  const there = new Set(files.map((f) => f.name));
  for (const id of used) {
    if (there.has(id)) continue;
    const f = await getFile(id).catch(() => undefined);
    if (f) await upCloud(`${DIR}/${id}`, f.blob);
  }
  for (const f of files)
    if (f.name !== FILE && !used.has(f.name) && Date.now() - Date.parse(f.stamp) > DAY) {
      await dropCloud(`${DIR}/${f.name}`).catch(() => undefined);
      await deleteFile(f.name).catch(() => undefined);
    }
}

/** Guarda una foto liviana (unos 100 KB) en el dispositivo; se sube con el tablero. */
export async function keepPhoto(src: Blob): Promise<string> {
  const b = await fitImage(src, 900, true);
  const id = `${uid()}.${b.type.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg'}`;
  await putFile('board', id, b, id);
  return id;
}
const urls = new Map<string, Promise<string | null>>();
export function photoUrl(id: string): Promise<string | null> {
  const had = urls.get(id);
  if (had) return had;
  const p = (async () => {
    const here = await getFile(id).catch(() => undefined);
    const blob = here?.blob ?? (await downCloud(`${DIR}/${id}`));
    if (!blob) return null;
    if (!here) await putFile('board', id, blob, id).catch(() => undefined);
    return URL.createObjectURL(blob);
  })().catch(() => null);
  urls.set(id, p);
  // Si no llegó, se intenta otra vez la próxima.
  void p.then((u) => !u && urls.delete(id));
  return p;
}
