/** Tus diseños, las fotos que subes, tus letras y Mi estilo, iguales en el iPhone, el iPad y la computadora.
 *  Viven en tu espacio privado (`assets/<uid>/disenos|fotos|letras`). El nombre del archivo lleva el id y la fecha: gana lo más nuevo. */
import { downCloud, dropCloud, fitImage, isFondo, listCloud, upCloud } from './cloudfiles';
import { isPub } from './brandphotos';
import { deleteFile, listFiles, putFile, type StoredFile, type StoredKind } from './mediastore';
import { brandStamp, loadBrand, keepBrand, type Brand } from './design';

type Kind = Extract<StoredKind, 'design' | 'img' | 'font'>;
const DIR: Record<Kind, string> = { design: 'disenos', img: 'fotos', font: 'letras' };
const KINDS: Kind[] = ['design', 'font', 'img'];
/** Marcas de lo que borraste: sin esto, otro dispositivo lo volvería a subir. */
const GONE = 'borrados';
const PENDING = 'dc_por_borrar';
const pending = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(PENDING) ?? '[]') as string[];
  } catch {
    return [];
  }
};
const setPending = (x: string[]) => {
  try {
    localStorage.setItem(PENDING, JSON.stringify(x));
  } catch { /* sin almacenamiento */ }
};
/** Por visita: suficientes para ponerse al día sin llenar la memoria del teléfono. */
const UP = 25;
const DOWN = 80;

const clean = (id: string) => id.replace(/^des:/, '');
const idOf = (k: Kind, x: string) => (k === 'design' ? `des:${x}` : x);
// Los stickers del diario se reconocen por su nombre («diario:…»): los dos puntos viajan como «=».
const slug = (t: string) => (t.startsWith('diario:') ? 'diario=' : '') + (t.replace(/^diario:/, '').normalize('NFD').replace(/[^\w ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'sin-nombre');
type Remote = { path: string; id: string; at: number; name: string };
const parse = (k: Kind, file: string): Remote | null => {
  const [id, at, name] = file.split('.');
  const n = parseInt(at ?? '', 36);
  return id && Number.isFinite(n) ? { path: `${DIR[k]}/${file}`, id: idOf(k, id), at: n, name: (name ?? '').replace(/-/g, ' ').replace(/^diario=/, 'diario:') } : null;
};
/** Lo que ya vive en otra parte o sale de un video no se sube: se puede volver a sacar. */
const mine = (k: Kind, f: StoredFile) => f.blob.size > 0 && /^[\w:-]+$/.test(f.id) && (k !== 'img' || (!isPub(f.id) && !isFondo(f.id) && f.name !== f.id && !/· (foto|cuadro) \d+$/.test(f.name)));

async function send(k: Kind, f: StoredFile): Promise<void> {
  const blob = k === 'img' ? await fitImage(f.blob, 1800, true) : f.blob;
  const ext = k === 'design' ? 'json' : k === 'font' ? 'bin' : blob.type.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg';
  // El nombre completo de un diseño va dentro del archivo; aquí, uno corto para reconocerlo.
  const body = k === 'design' ? new Blob([JSON.stringify({ name: f.name, body: await f.blob.text() })], { type: 'application/json' }) : blob;
  await upCloud(`${DIR[k]}/${clean(f.id)}.${f.at.toString(36)}.${slug(f.name)}.${ext}`, body);
}
async function bring(k: Kind, r: Remote): Promise<void> {
  const b = await downCloud(r.path);
  if (!b) throw new Error('sin señal');
  if (k === 'design') {
    const x = JSON.parse(await b.text()) as { name: string; body: string };
    await putFile('design', x.name, new Blob([x.body], { type: 'application/json' }), r.id, r.at);
  } else await putFile(k, r.name, b, r.id, r.at);
}

async function syncBrand(): Promise<boolean> {
  const b = await downCloud('estilo/marca.json');
  const there = b ? (JSON.parse(await b.text()) as { at: number; brand: Brand }) : null;
  const here = brandStamp();
  if (there && there.at > here) {
    keepBrand(there.brand, there.at);
    return true;
  }
  if (here && (!there || here > there.at)) await upCloud('estilo/marca.json', new Blob([JSON.stringify({ at: here, brand: loadBrand() })], { type: 'application/json' }));
  return false;
}

let running: Promise<boolean> | null = null;
/** Pone al día este dispositivo y la nube. Devuelve si llegó algo nuevo. */
export function syncMine(paused: () => boolean = () => false): Promise<boolean> {
  // Si ya hay una vuelta en marcha, lo nuevo va en la siguiente.
  if (running) return running.then(() => syncMine(paused));
  running = (async () => {
    let news = await syncBrand().catch(() => false);
    // Si la lista no llega, no se toca nada.
    for (const key of pending()) await upCloud(`${GONE}/${key}`, new Blob(['1'], { type: 'text/plain' })).then(() => setPending(pending().filter((x) => x !== key)));
    // Lo que guardaste otra vez después de borrarlo se queda.
    const goneAt = new Map((await listCloud(GONE)).map((x) => [x.name, Date.parse(x.stamp) || 0]));
    const gone = (k: Kind, id: string, at: number) => at <= (goneAt.get(`${k}.${clean(id)}`) ?? 0);
    for (const k of KINDS) {
      const files = (await listCloud(DIR[k])).flatMap((x) => parse(k, x.name) ?? []).sort((a, b) => b.at - a.at);
      const last = new Map<string, Remote>();
      for (const r of files) {
        if (last.has(r.id) || gone(k, r.id, r.at)) void dropCloud(r.path).catch(() => undefined);
        else last.set(r.id, r);
      }
      const here = new Map((await listFiles(k)).map((f) => [f.id, f]));
      for (const f of here.values()) if (gone(k, f.id, f.at)) {
        await deleteFile(f.id);
        here.delete(f.id);
        news = true;
      }
      let n = 0;
      for (const r of last.values()) {
        if (paused() || n >= DOWN) break;
        if ((here.get(r.id)?.at ?? 0) >= r.at) continue;
        if (await bring(k, r).then(() => true).catch(() => false)) news = true;
        n++;
      }
      n = 0;
      for (const f of here.values()) {
        if (paused() || n >= UP) break;
        if (!mine(k, f) || (last.get(f.id)?.at ?? 0) >= f.at) continue;
        await send(k, f).catch(() => undefined);
        n++;
        // Un respiro entre fotos: abrir muchas seguidas pesa en el teléfono.
        await new Promise((r) => setTimeout(r, 250));
      }
    }
    return news;
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Hay algo nuevo tuyo que guardar en la nube. */
export const mineChanged = () => {
  window.dispatchEvent(new Event('dc:mio'));
};
/** Borra de este dispositivo y de los demás. */
export async function forgetMine(k: Kind, id: string): Promise<void> {
  await deleteFile(id);
  setPending([...new Set([...pending(), `${k}.${clean(id)}`])]);
  mineChanged();
}
