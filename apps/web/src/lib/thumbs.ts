/** Miniaturas que faltan. Primero usa el clip si ya está en el teléfono; si no, lee solo un pedacito desde Drive. */
import { supabase } from './supabase';
import { cached, ensureDrive, inPool } from './clipcache';
import { driveConnected, driveRange, driveSize } from './drive';
import { loadEngine } from './render';

export function thumbOf(src: CanvasImageSource, w: number, h: number): string {
  const c = document.createElement('canvas');
  c.width = 200;
  c.height = Math.min(360, Math.max(1, Math.round((h * 200) / w)));
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.62);
}

async function frameOf(drive: string): Promise<string | null> {
  const [c] = await canvasesOf(drive, null, 200);
  return c ? thumbOf(c, c.width, c.height) : null;
}
/** Fotos de un clip en los momentos pedidos (0 a 1), sin bajar el video entero. */
export async function framesOf(drive: string, at: number[], width: number): Promise<Blob[]> {
  const out: Blob[] = [];
  for (const c of await canvasesOf(drive, at, width)) {
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.9));
    if (b) out.push(b);
  }
  return out;
}
/** Seis momentos de un video recién escogido del teléfono, para que ella elija la foto. */
export async function framesOfFile(file: Blob, at: number[], width: number): Promise<Blob[]> {
  const mb = await loadEngine();
  const out: Blob[] = [];
  for (const c of await canvasesIn(new mb.BlobSource(file), at, width)) {
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.9));
    if (b) out.push(b);
  }
  return out;
}
async function canvasesOf(drive: string, moments: number[] | null, width: number): Promise<HTMLCanvasElement[]> {
  const mb = await loadEngine();
  const local = await cached(drive);
  let source;
  if (local) source = new mb.BlobSource(local);
  else {
    await ensureDrive(false);
    const size = await driveSize(drive);
    if (!size) return [];
    source = new mb.CustomSource({ getSize: () => size, read: (a, b) => driveRange(drive, a, b), maxCacheSize: 8 * 1024 * 1024, prefetchProfile: 'network' });
  }
  return canvasesIn(source, moments, width);
}
type Src = ConstructorParameters<Awaited<ReturnType<typeof loadEngine>>['Input']>[0]['source'];
async function canvasesIn(source: Src, moments: number[] | null, width: number): Promise<HTMLCanvasElement[]> {
  const mb = await loadEngine();
  const input = new mb.Input({ source, formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) return [];
    const sink = new mb.CanvasSink(track, { width });
    const first = await track.getFirstTimestamp();
    const total = await track.computeDuration();
    const out: HTMLCanvasElement[] = [];
    for (const t of moments ? moments.map((m) => m * total) : [Math.min(0.5, total / 2)]) {
      const f = await sink.getCanvas(Math.max(first, t));
      if (f) out.push(f.canvas as HTMLCanvasElement);
    }
    return out;
  } finally {
    input.dispose();
  }
}

const tried = new Set<string>();
/** Llena de dos en dos y guarda cada una (unos 8 KB) para no volver a sacarla. */
export async function fillThumbs(list: { id: string; drive: string; name: string }[], onThumb: (id: string, url: string) => void, stop: { now: boolean }): Promise<void> {
  await inPool(list.filter((x) => !tried.has(x.id)), 2, async (x) => {
    if (stop.now) return;
    tried.add(x.id);
    const url = await Promise.race([frameOf(x.drive).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 25_000))]);
    if (!url) {
      if (!driveConnected()) tried.delete(x.id);
      return;
    }
    onThumb(x.id, url);
    await supabase.from('media_assets').update({ thumbnail: url }).eq('id', x.id);
  });
}
