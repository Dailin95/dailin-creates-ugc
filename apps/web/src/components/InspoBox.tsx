import { useEffect, useRef, useState, type DragEvent } from 'react';
import { addInspo } from '../lib/inspo';
import { mergeCounts, usual, type Count } from '../lib/counts';
import { firstLine, linksIn, makeup, scanLink, scanShot, scanVideo } from '../lib/scan';
import { useToast } from '../lib/toast';

type Draft = { id: string; url: string; author: string; caption: string; hook: string; typed: boolean; views: string; avg: string; note: string; said: string; first: string; shown: string; made: string; counts: Count[]; warn: string[]; work: string[] };
const KEY = 'dc_inspo_v1';
const blank = (): Draft => ({ id: crypto.randomUUID(), url: '', author: '', caption: '', hook: '', typed: false, views: '', avg: '', note: '', said: '', first: '', shown: '', made: '', counts: [], warn: [], work: [] });
function stored(): Draft[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Draft[];
    return Array.isArray(v) ? v.map((d) => ({ ...blank(), ...d, work: [] })).filter((d) => d.url || d.hook || d.made || d.counts.length) : [];
  } catch {
    return [];
  }
}
const fmt = (n: number) => n.toLocaleString('es');
const digits = (v: string) => Math.max(0, Math.round(Number(v) || 0));

/** Una sola caja: enlaces, videos y capturas. Escanea lo que le des y deja la ficha lista para revisar y guardar. */
export function InspoBox({ saved, onSaved }: { saved: string[]; onSaved: () => void }) {
  const toast = useToast();
  const [list, setList] = useState<Draft[]>(stored);
  const [link, setLink] = useState('');
  const [lang, setLang] = useState<'spanish' | 'english'>('spanish');
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const live = useRef(list);
  live.current = list;
  const line = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch {
      // Sin espacio: las fichas siguen en pantalla.
    }
  }, [list]);

  const change = (fn: (l: Draft[]) => Draft[]) => {
    live.current = fn(live.current);
    setList(live.current);
  };
  const edit = (id: string, fn: (d: Draft) => Partial<Draft>) =>
    change((l) => l.map((d) => {
      if (d.id !== id) return d;
      const n = { ...d, ...fn(d) };
      // Mientras no lo cambies tú, el gancho es lo primero que dice; si no habla, lo que se lee.
      return n.typed ? n : { ...n, hook: (n.first || n.shown || firstLine(n.caption.replace(/#\S+/g, ''))).slice(0, 200) };
    }));
  /** Un trabajo a la vez: dos videos juntos no caben en la memoria del teléfono. */
  function run(id: string, label: string, job: (say: (s: string) => void) => Promise<void>) {
    edit(id, (d) => ({ work: [...d.work, label] }));
    const wait = line.current;
    line.current = (async () => {
      await wait;
      if (live.current.some((d) => d.id === id))
        try {
          await job((s) => edit(id, (d) => ({ work: [s, ...d.work.slice(1)] })));
        } catch (e) {
          edit(id, (d) => ({ warn: [...d.warn, (e as Error).message] }));
        }
      edit(id, (d) => ({ work: d.work.slice(1) }));
    })();
  }
  function open(match: (d: Draft) => boolean): string {
    const at = live.current.find(match);
    if (at) return at.id;
    const d = blank();
    change((l) => [d, ...l]);
    return d.id;
  }
  function addLinks(text: string): boolean {
    const urls = linksIn(text);
    if (!urls.length) return false;
    urls.forEach((url) => {
      if (saved.includes(url) || live.current.some((d) => d.url === url)) return toast('Ese enlace ya lo tienes.');
      const id = open((d) => !d.url && urls.length === 1);
      edit(id, () => ({ url }));
      run(id, 'Leyendo el enlace…', async () => {
        const r = await scanLink(url);
        if (r && saved.includes(r.url)) {
          change((l) => l.filter((d) => d.id !== id));
          return toast('Ese enlace ya lo tienes.');
        }
        edit(id, (d) => (r ? { url: r.url, author: r.author || d.author, caption: r.caption } : { warn: [...d.warn, 'La red no dejó leer este enlace. Sube el video o una captura y sigo desde ahí.'] }));
      });
    });
    return true;
  }
  function addFiles(files: File[]) {
    const isVideo = (f: File) => f.type.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(f.name);
    const vids = files.filter(isVideo);
    const pics = files.filter((f) => !isVideo(f) && (f.type.startsWith('image/') || /\.(heic|jpe?g|png|webp)$/i.test(f.name)));
    if (!vids.length && !pics.length) return toast('Sube un video o una captura de pantalla.', 'error');
    let last = '';
    vids.forEach((f) => {
      const id = (last = open((d) => vids.length === 1 && !d.made && !d.work.some((w) => /video/i.test(w))));
      run(id, 'Video en espera…', async (say) => {
        const v = await scanVideo(f, lang, say);
        edit(id, (d) => ({ said: v.said, first: v.first, shown: v.shown, made: makeup(v), warn: v.missed.length ? [...d.warn, `No pude leer ${v.missed.join(' ni ')} de este video.`] : d.warn }));
      });
    });
    const to = last || open(() => true);
    pics.forEach((f) =>
      run(to, 'Captura en espera…', async (say) => {
        say('Leyendo los números de la captura…');
        const r = await scanShot(f);
        edit(to, (d) => {
          const counts = mergeCounts(d.counts, r.counts);
          const v = r.counts.find((x) => x.kind === 'vistas');
          const views = d.views || (v ? String(v.n) : '');
          return { counts, author: d.author || r.author, views, avg: d.avg || String((views && usual(counts, digits(views))) || ''), warn: r.counts.length ? d.warn : [...d.warn, 'No encontré números en esa captura.'] };
        });
      })
    );
  }
  async function paste() {
    try {
      const t = await navigator.clipboard.readText();
      if (!addLinks(t)) toast('No hay un enlace copiado. Cópialo en TikTok o Instagram y vuelve.', 'error');
    } catch {
      toast('Toca la caja y pega el enlace ahí.', 'error');
    }
  }
  function drop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    const files = [...e.dataTransfer.files];
    if (files.length) addFiles(files);
    else addLinks(e.dataTransfer.getData('text'));
  }
  async function save(d: Draft) {
    const hook = d.hook.trim() || (d.author ? `Video de ${d.author}` : 'Video guardado');
    setBusy(true);
    try {
      await addInspo({ hook: hook.slice(0, 200), url: d.url || null, views: digits(d.views), avg: digits(d.avg), note: d.note.trim(), author: d.author, made: d.made, shown: d.shown, said: d.said, caption: d.caption });
      change((l) => l.filter((x) => x.id !== d.id));
      toast('Inspiración guardada.');
      onSaved();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setBusy(false);
  }
  return (
    <section className="ib">
      <div className={`card form ib-drop${over ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
        <h2>Dame algo que te gustó</h2>
        <p className="muted">Un enlace, un pedazo de video o una captura. Yo saco los datos.</p>
        <textarea rows={2} value={link} aria-label="Enlaces" placeholder="Pega aquí uno o varios enlaces" onChange={(e) => setLink(addLinks(e.target.value) ? '' : e.target.value)} />
        <button type="button" className="btn pink" onClick={() => void paste()}>Pegar enlace copiado</button>
        <div className="ib-row">
          <label className="btn dark ib-pick">Subir video<input type="file" accept="video/*" multiple onChange={(e) => { addFiles([...(e.target.files ?? [])]); e.target.value = ''; }} /></label>
          <label className="btn dark ib-pick">Subir captura<input type="file" accept="image/*" multiple onChange={(e) => { addFiles([...(e.target.files ?? [])]); e.target.value = ''; }} /></label>
        </div>
        <div className="ib-seg" role="group" aria-label="Idioma del video">
          <span>El video habla en</span>
          <button type="button" aria-pressed={lang === 'spanish'} onClick={() => setLang('spanish')}>Español</button>
          <button type="button" aria-pressed={lang === 'english'} onClick={() => setLang('english')}>Inglés</button>
        </div>
        <p className="muted">Para saber cuánto supera lo normal, sube una captura del perfil de esa cuenta, donde salen las vistas de sus videos.</p>
      </div>
      {list.map((d) => {
        const hooks = [['Dice', d.first], ['Se lee', d.shown], ['Descripción', firstLine(d.caption.replace(/#\S+/g, ''))]].filter(([, t], i, a) => t && a.findIndex((x) => x[1] === t) === i);
        const nums = d.counts.filter((c) => c.kind === '' || c.kind === 'vistas');
        const times = digits(d.avg) && digits(d.views) ? digits(d.views) / digits(d.avg) : 0;
        return (
          <article key={d.id} className="card form ib-draft" aria-label="Inspiración por guardar">
            {d.work.length > 0 && <p className="ib-busy" role="status">{d.work[0]}</p>}
            {(d.author || d.url) && <p><b>{d.author || 'Enlace'}</b>{d.url && <> · <a href={d.url} target="_blank" rel="noreferrer">Ver publicación</a></>}</p>}
            {d.made && <p>{d.made}</p>}
            {d.warn.map((w, i) => <p key={i} className="muted">{w}</p>)}
            <label>Gancho<textarea rows={2} value={d.hook} maxLength={200} placeholder="Sale solo al escanear el video" onChange={(e) => edit(d.id, () => ({ hook: e.target.value, typed: true }))} /></label>
            {hooks.length > 1 && (
              <div className="ib-chips" role="group" aria-label="Otros ganchos encontrados">
                {hooks.map(([k, t]) => <button type="button" key={k} aria-pressed={d.hook === t} onClick={() => edit(d.id, () => ({ hook: t, typed: true }))}>{k}: {t}</button>)}
              </div>
            )}
            {nums.length > 0 && (
              <>
                <p><b>Toca las vistas de este video</b></p>
                <div className="ib-chips" role="group" aria-label="Números de la captura">
                  {nums.map((c, i) => <button type="button" key={i} aria-pressed={digits(d.views) === c.n} onClick={() => edit(d.id, () => ({ views: String(c.n), avg: String(usual(d.counts, c.n) || '') }))}>{c.label}</button>)}
                </div>
              </>
            )}
            <div className="es-two">
              <label>Vistas<input type="number" min={0} inputMode="numeric" value={d.views} onChange={(e) => edit(d.id, () => ({ views: e.target.value }))} /></label>
              <label>Promedio de la cuenta<input type="number" min={0} inputMode="numeric" value={d.avg} onChange={(e) => edit(d.id, () => ({ avg: e.target.value }))} /></label>
            </div>
            {times > 0 && <p><b>{times.toFixed(1).replace('.', ',')} veces lo normal</b> de esa cuenta ({fmt(digits(d.views))} vistas).</p>}
            {d.said && <details><summary>Todo lo que dice</summary><p>{d.said}</p></details>}
            <label>Qué te gustó (opcional)<input value={d.note} maxLength={400} onChange={(e) => edit(d.id, () => ({ note: e.target.value }))} /></label>
            <div className="actions">
              <button type="button" className="btn pink" disabled={busy || d.work.length > 0} onClick={() => void save(d)}>Guardar</button>
              <button type="button" className="btn ghost" onClick={() => change((l) => l.filter((x) => x.id !== d.id))}>Quitar</button>
            </div>
          </article>
        );
      })}
    </section>
  );
}
