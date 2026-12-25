import { useEffect, useMemo, useState } from 'react';
import { fetchFile, fitImage, isFondo } from '../lib/cloudfiles';
import { isPub, pubName, pubUrl } from '../lib/brandphotos';
import { listFiles, putFile } from '../lib/mediastore';
import { framesOfFile } from '../lib/thumbs';

const AT = [0.08, 0.25, 0.42, 0.58, 0.75, 0.92];
/** La foto de una toma: la subes, la sacas de un video tuyo o la escoges de las que ya tienes. Nunca salen casas ni fondos de relleno. */
export function ScenePics({ now, frames, onPick, onError }: { now?: string; frames: string[]; onPick: (fileId: string) => void; onError: (t: string) => void }) {
  const [mine, setMine] = useState<string[]>([]);
  const [shots, setShots] = useState<string[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const ids = useMemo(() => [...new Set([...shots, ...frames, ...mine])].slice(0, 30), [shots, frames, mine]);
  useEffect(() => {
    void listFiles('img').then((fs) => setMine(fs.map((f) => f.id).filter((x) => !isPub(x) && !isFondo(x)))).catch(() => undefined);
  }, []);
  useEffect(() => {
    let on = true;
    const made: string[] = [];
    void Promise.all(ids.map(async (id) => {
      if (isPub(id)) return [id, pubUrl(id)] as const;
      const f = await fetchFile(id).catch(() => null);
      if (!f || !on) return null;
      const u = URL.createObjectURL(f.blob);
      made.push(u);
      return [id, u] as const;
    })).then((xs) => on && setUrls(Object.fromEntries(xs.filter((x) => x !== null))));
    return () => {
      on = false;
      made.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [ids]);
  async function open(f: File | undefined) {
    if (!f) return;
    const video = f.type.startsWith('video/') || /\.(mov|mp4|m4v)$/i.test(f.name);
    setBusy(video ? 'Sacando fotos…' : 'Abriendo…');
    try {
      if (!video) onPick((await putFile('img', f.name, await fitImage(f, 2200))).id);
      else {
        const got = await framesOfFile(f, AT, 1080);
        if (!got.length) throw new Error('No pude leer ese video. Prueba con otro o sube una captura.');
        const made: string[] = [];
        for (const [i, b] of got.entries()) made.push((await putFile('img', `${f.name} · foto ${i + 1}`, b)).id);
        setShots(made);
      }
    } catch (e) {
      onError(e instanceof Error ? e.message : 'No pude abrir ese archivo.');
    }
    setBusy('');
  }
  return (
    <div className="bgp">
      {shots.length > 0 && <p className="muted" role="status">Estas salen de tu video. Toca la que quieras.</p>}
      <div className="bgp-g">
        <label className="bgp-up">{busy || '+ Foto o video'}<input type="file" accept="image/*,video/*" disabled={!!busy} onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ''; }} /></label>
        {ids.map((id, k) => urls[id] && (
          <button key={id} type="button" className={id === now ? 'on' : ''} aria-pressed={id === now} aria-label={isPub(id) ? `Foto ${pubName(id)}` : `Foto ${k + 1}`} onClick={() => onPick(id)}><img src={urls[id]} alt="" loading="lazy" /></button>
        ))}
      </div>
    </div>
  );
}
