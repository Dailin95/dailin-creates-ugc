import { useEffect, useMemo, useState } from 'react';
import { photoOf, type Doc } from '../lib/design';
import { fetchFile, fitImage, isFondo } from '../lib/cloudfiles';
import { isPub, pubName, pubUrl } from '../lib/brandphotos';
import { listFiles, putFile } from '../lib/mediastore';

/** Elige otra foto de fondo para una pieza sin salir de la pantalla. En carrusel e historias, primero cuál diapositiva. */
export function BgPicker({ doc, frames, onPick, onError }: { doc: Doc; frames: string[]; onPick: (i: number, fileId: string) => void; onError: (t: string) => void }) {
  const [i, setI] = useState(0);
  const [mine, setMine] = useState<string[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const at = Math.min(i, doc.slides.length - 1);
  const now = photoOf(doc.slides[at]);
  // Primero las de este video; después las últimas que subiste.
  const ids = useMemo(() => [...new Set([...mine.slice(0, 1).filter((x) => x === now), ...frames, ...mine])].slice(0, 24), [frames, mine, now]);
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
  async function upload(f: File | undefined) {
    if (!f) return;
    setBusy(true);
    try {
      const x = await putFile('img', f.name, await fitImage(f, 2200));
      setMine((m) => [x.id, ...m]);
      onPick(at, x.id);
    } catch (e) {
      onError(e instanceof Error ? e.message : 'No pude abrir esa foto.');
    }
    setBusy(false);
  }
  return (
    <div className="bgp">
      {doc.slides.length > 1 && (
        <div className="bgp-n" role="group" aria-label="Diapositiva">
          {doc.slides.map((s, j) => <button key={s.id} type="button" className={j === at ? 'chip-btn on' : 'chip-btn'} aria-pressed={j === at} aria-label={`Diapositiva ${j + 1}`} onClick={() => setI(j)}>{j + 1}</button>)}
        </div>
      )}
      <div className="bgp-g">
        <label className="bgp-up">{busy ? 'Abriendo…' : '+ Subir foto'}<input type="file" accept="image/*" disabled={busy} onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} /></label>
        {ids.map((id, k) => urls[id] && (
          <button key={id} type="button" className={id === now ? 'on' : ''} aria-pressed={id === now} aria-label={isPub(id) ? `Fondo ${pubName(id)}` : `Foto ${k + 1}`} onClick={() => onPick(at, id)}><img src={urls[id]} alt="" loading="lazy" /></button>
        ))}
      </div>
    </div>
  );
}
