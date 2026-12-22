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
  const mb = await loadEngine();
  const local = await cached(drive);
  let source;
  if (local) source = new mb.BlobSource(local);
  else {
    await ensureDrive(false);
    const size = await driveSize(drive);
    if (!size) return null;
    source = new mb.CustomSource({ getSize: () => size, read: (a, b) => driveRange(drive, a, b), maxCacheSize: 8 * 1024 * 1024, prefetchProfile: 'network' });
  }
  const input = new mb.Input({ source, formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) return null;
    const sink = new mb.CanvasSink(track, { width: 200 });
    const at = Math.max(await track.getFirstTimestamp(), Math.min(0.5, (await track.computeDuration()) / 2));
    const f = await sink.getCanvas(at);
    return f ? thumbOf(f.canvas, f.canvas.width, f.canvas.height) : null;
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
