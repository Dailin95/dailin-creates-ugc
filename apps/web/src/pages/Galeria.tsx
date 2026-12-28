import { SALE } from '../lib/edicion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { connectDrive, driveConnected, ensureThemeFolder, pickFromDrive, restoreDrive } from '../lib/drive';
import { DriveAuto } from '../components/DriveAuto';
import { ALL, ClipWall, inTheme, themesIn, type WallClip } from '../components/ClipWall';
import { cleanTheme, NO_THEME, THEMES } from '../lib/themes';
import { findDuplicate } from '../lib/dupes';
import { fmtDur } from '../lib/clipmeta';
import { fillThumbs } from '../lib/thumbs';
import { getClip } from '../lib/clipcache';
import { saveClipToDrive } from '../lib/ingest';
import { useToast } from '../lib/toast';
import './library.css';
import './galeria.css';

type Clip = WallClip & { drive_file_id: string; size_bytes: number | null; notes: string | null };
type Job = { id: number; file: File; theme: string; place: string; name: string; pct: number; state: 'wait' | 'up' | 'ok' | 'bad'; msg?: string };
const many = (n: number) => (n === 1 ? '1 video' : `${n} videos`);
const OTHER = '__nuevo';

export function Galeria() {
  const toast = useToast();
  const nav = useNavigate();
  const [clips, setClips] = useState<Clip[] | null>(null);
  const [error, setError] = useState('');
  const [theme, setTheme] = useState(ALL);
  const [picked, setPicked] = useState<string[]>([]);
  const [sheet, setSheet] = useState<'' | 'tema' | 'video'>('');
  const [name, setName] = useState('');
  const [fresh, setFresh] = useState('');
  const [busy, setBusy] = useState(false);
  const [see, setSee] = useState<{ name: string; url: string } | null>(null);
  const [connected, setConnected] = useState(driveConnected());
  // Subir
  const [upTheme, setUpTheme] = useState('');
  const [upNew, setUpNew] = useState('');
  const [place, setPlace] = useState('');
  const [jobs, setJobs] = useState<Job[]>([]);
  /** Escogidos antes de decir el tema: esperan aquí, no se pierden. */
  const [held, setHeld] = useState<File[]>([]);
  const [choosing, setChoosing] = useState(false);
  const [note, setNote] = useState('');
  const line = useRef<Job[]>([]);
  const running = useRef(false);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const { data, error: e } = await supabase
      .from('media_assets')
      .select('id,filename,project_name,duration_seconds,thumbnail,theme,shot_at,notes,width,height,size_bytes,drive_file_id,transcript')
      .eq('kind', 'video').eq('is_final', false).is('archived_at', null).not('drive_file_id', 'is', null)
      .order('shot_at', { ascending: false, nullsFirst: false });
    if (e) return setError('No pude abrir tu Galería. Revisa tu internet y prueba otra vez.');
    setError('');
    // Los videos de otras creadoras son para mirar, no para usar en los tuyos.
    setClips(((data ?? []) as Clip[]).filter((c) => !/^referencias?$/i.test(c.project_name ?? '')));
  }, []);
  useEffect(() => {
    void load();
    void restoreDrive().then((ok) => ok && setConnected(true));
    const more = () => void load();
    window.addEventListener('dc:drive-nuevos', more);
    return () => window.removeEventListener('dc:drive-nuevos', more);
  }, [load]);

  const all = clips ?? [];
  const known = themesIn(all).filter((t) => t !== NO_THEME);
  const choices = [...new Set([...THEMES, ...known])];
  const bare = inTheme(all, theme).filter((c) => !c.thumbnail).slice(0, 24) as Clip[];
  useEffect(() => {
    if (!bare.length || !connected) return undefined;
    const stop = { now: false };
    void fillThumbs(bare.map((c) => ({ id: c.id, drive: c.drive_file_id, name: c.filename ?? '' })), (id, thumbnail) => setClips((l) => l && l.map((c) => (c.id === id ? { ...c, thumbnail } : c))), stop);
    return () => {
      stop.now = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, connected, clips === null]);

  async function watch(c: Clip) {
    setBusy(true);
    try {
      if (!driveConnected()) await connectDrive();
      setSee({ name: c.filename ?? 'Video', url: URL.createObjectURL(await getClip(c.drive_file_id)) });
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setBusy(false);
  }
  const closeSee = () => setSee((s) => { if (s) URL.revokeObjectURL(s.url); return null; });

  async function putTheme(raw: string) {
    const t = cleanTheme(raw, known);
    if (!t || t === NO_THEME || t === ALL) return;
    setBusy(true);
    const { error: e } = await supabase.from('media_assets').update({ theme: t }).in('id', picked);
    setBusy(false);
    if (e) return toast('No se pudo guardar. Prueba otra vez.', 'error');
    setClips((l) => l && l.map((c) => (picked.includes(c.id) ? { ...c, theme: t } : c)));
    toast(`${picked.length === 1 ? '1 video está' : `${picked.length} videos están`} ahora en ${t}`);
    setPicked([]);
    setSheet('');
    setFresh('');
    setTheme(t);
  }

  function askVideo() {
    const t = [...new Set(all.filter((c) => picked.includes(c.id)).map((c) => c.theme).filter(Boolean))];
    setName(`${t.length === 1 ? t[0] : 'Video'} ${new Date().toLocaleDateString('es', { day: 'numeric', month: 'short' })}`);
    setSheet('video');
  }
  /** Un video nuevo con lo escogido. Las tomas siguen en su lugar: no se copian ni se mueven. */
  async function makeVideo() {
    const base = name.trim() || 'Video nuevo';
    setBusy(true);
    const { data, error: e } = await supabase.from('video_projects').select('p:timeline->>project');
    setBusy(false);
    if (e) return toast('No pude abrir tus videos. Revisa tu internet y prueba otra vez.', 'error');
    // Con el mismo nombre se abriría la edición de otro video.
    const used = new Set([...all.map((c) => c.project_name), ...((data ?? []) as { p: string | null }[]).map((r) => r.p)].map((x) => (x ?? '').toLowerCase()));
    let n = base;
    for (let i = 2; used.has(n.toLowerCase()); i++) n = `${base} ${i}`;
    nav(`/centro/montaje?n=${encodeURIComponent(n)}&c=${picked.join(',')}`);
  }

  const target = upTheme === OTHER ? cleanTheme(upNew, known) : upTheme;
  const uploading = jobs.some((j) => j.state === 'wait' || j.state === 'up');
  const lost = jobs.filter((j) => j.state === 'bad');
  const put = (id: number, p: Partial<Job>) => setJobs((js) => js.map((j) => (j.id === id ? { ...j, ...p } : j)));

  /** Lo que devuelve el selector. Siempre se dice qué pasó: antes, si algo fallaba aquí, no salía nada. */
  function chosen(files: File[]) {
    setChoosing(false);
    if (!files.length) return setNote('No llegó ningún video. Si están en iCloud, ábrelos primero en Fotos para que bajen y escógelos otra vez.');
    const good = files.filter((f) => f.size > 0);
    const empty = files.length - good.length;
    setNote(empty ? `${many(empty)} ${empty === 1 ? 'llegó vacío' : 'llegaron vacíos'}. Ábrelos en Fotos para que bajen de iCloud y escógelos otra vez.` : '');
    if (!good.length) return;
    if (target) enqueue(good);
    else setHeld((h) => [...h, ...good]);
  }
  function enqueue(files: File[]) {
    if (!files.length || !target) return;
    const next = [...files].sort((a, b) => a.lastModified - b.lastModified).map((file): Job => ({ id: ++seq.current, file, theme: target, place: place.trim(), name: file.name, pct: 0, state: 'wait' }));
    setHeld([]);
    setJobs((js) => [...js.filter((j) => running.current || j.state === 'bad'), ...next]);
    line.current.push(...next);
    void run();
  }
  function retry() {
    const again = lost.map((j): Job => ({ ...j, pct: 0, state: 'wait', msg: undefined }));
    setJobs((js) => js.map((j) => again.find((x) => x.id === j.id) ?? j));
    line.current.push(...again);
    void run();
  }
  /** Sube la fila de uno en uno. Se puede sumar más mientras corre. */
  async function run() {
    if (running.current) return;
    running.current = true;
    // Con la pantalla apagada el iPhone corta la subida.
    let lock: { release: () => Promise<void> } | null = null;
    const have = [...all];
    let ok = 0;
    let last = '';
    try {
      if (!driveConnected()) await connectDrive();
      setConnected(true);
      try {
        lock = (await (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen')) ?? null;
      } catch { /* el teléfono no lo permite */ }
      for (let j = line.current.shift(); j; j = line.current.shift()) {
        const { id, file: f, theme: to } = j;
        last = to;
        const dup = findDuplicate(have, f.name, f.size);
        if (dup) {
          put(id, { state: 'ok', msg: `Ya estaba en «${dup.project_name ?? 'tu Biblioteca'}»` });
          continue;
        }
        put(id, { state: 'up' });
        try {
          const project = j.place || to;
          await saveClipToDrive(f, project, (p) => put(id, { pct: Math.round(p * 100) }), `Archivo original: ${f.name}`, undefined, to);
          have.push({ id: `nuevo-${id}`, filename: f.name, notes: null, size_bytes: f.size, project_name: project } as Clip);
          ok++;
          put(id, { state: 'ok', msg: '✓ Listo' });
        } catch (e) {
          put(id, { state: 'bad', msg: (e as Error).message });
        }
      }
    } catch (e) {
      const left = line.current.splice(0).map((j) => j.id);
      setJobs((js) => js.map((j) => (left.includes(j.id) ? { ...j, state: 'bad', msg: 'No subió: Drive no está conectado' } : j)));
      toast((e as Error).message, 'error');
    }
    void lock?.release().catch(() => undefined);
    running.current = false;
    if (ok) {
      setTheme(last);
      toast(`${ok === 1 ? '1 video subió' : `${ok} videos subieron`} a ${last}`);
    }
    await load();
    // Lo que se escogió justo al terminar.
    if (line.current.length) void run();
  }

  async function folders() {
    setBusy(true);
    try {
      if (!driveConnected()) await connectDrive();
      setConnected(true);
      for (const t of choices) await ensureThemeFolder(t);
      toast('Tus carpetas están en Drive: 01 Material › Galería');
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setBusy(false);
  }

  const secs = all.filter((c) => picked.includes(c.id)).reduce((a, c) => a + (c.duration_seconds ?? 0), 0);

  return (
    <>
      <h1 className="h1">Galería</h1>
      <p className="lead">Todos tus videos por tema. Escoge los que quieras, de cualquier día, y haz un video nuevo con ellos.</p>
      {error && <div className="error">{error} <button type="button" className="btn ghost small" onClick={() => void load()}>Reintentar</button></div>}

      <details className="card form gal-up" open={clips?.length === 0 || jobs.length > 0 || held.length > 0 || undefined}>
        <summary>Subir videos a un tema</summary>
        <label>
          Tema
          <select value={upTheme} onChange={(e) => setUpTheme(e.target.value)}>
            <option value="">Elige un tema…</option>
            {choices.map((t) => <option key={t} value={t}>{t}</option>)}
            <option value={OTHER}>+ Tema nuevo</option>
          </select>
        </label>
        {upTheme === OTHER && <label>Nombre del tema<input value={upNew} maxLength={40} onChange={(e) => setUpNew(e.target.value)} placeholder="Ejemplo: Conciertos" /></label>}
        <label>Lugar o viaje (opcional)<input value={place} maxLength={60} onChange={(e) => setPlace(e.target.value)} placeholder="Ejemplo: Zoo de Miami" /></label>
        {held.length > 0 && (
          <div className="gal-held" role="status">
            <b>{held.length === 1 ? '1 video listo' : `${held.length} videos listos`}</b>
            {target ? <button type="button" className="btn pink" onClick={() => enqueue(held)}>Subir a {target}</button> : <p>Elige arriba el tema para subirlos.</p>}
            <button type="button" className="btn ghost" onClick={() => setHeld([])}>Quitar</button>
          </div>
        )}
        <label className={`btn ${held.length ? 'ghost' : 'pink'} gal-file`}>
          {uploading ? 'Sumar más videos' : 'Elegir videos'}
          <input ref={(el) => { if (el) el.oncancel = () => setChoosing(false); }} type="file" accept="video/*,.mov,.mp4,.m4v" multiple onClick={() => { setChoosing(true); setNote(''); }} onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ''; chosen(f); }} />
        </label>
        {choosing && <p className="gal-note" role="status">Si escogiste varios, tu iPad o iPhone los prepara antes de entregarlos y puede tardar unos minutos. Espera en esta pantalla.</p>}
        {note && <p className="gal-note bad" role="alert">{note}</p>}
        <button type="button" className="btn ghost" hidden={SALE} disabled={!target || uploading} onClick={() => pickFromDrive(place.trim() || target, target)}>Traer de Drive a este tema</button>
        {uploading && <p className="gal-note" role="status">Subiendo {jobs.filter((j) => j.state === 'ok' || j.state === 'bad').length + 1} de {jobs.length}. No cierres esta pantalla.</p>}
        {jobs.length > 0 && <ul className="gal-jobs">{jobs.map((j) => <li key={j.id} className={j.state}><span>{j.name}</span><small>{j.state === 'wait' ? 'En cola' : j.state === 'up' ? `${j.pct}%` : j.msg}</small></li>)}</ul>}
        {lost.length > 0 && !uploading && <button type="button" className="btn dark" onClick={retry}>Reintentar ({lost.length})</button>}
        {jobs.length > 0 && !uploading && <button type="button" className="btn ghost" onClick={() => setJobs([])}>Quitar la lista</button>}
        <details className="gal-drive" hidden={SALE}>
          <summary>Prefiero subirlos directo a Drive</summary>
          <ol>
            <li>Toca «Crear mis carpetas en Drive». Quedan en 01 Material › Galería, una por tema.</li>
            <li>En la app de Drive, sube tus videos a la carpeta del tema. Si es un viaje, haz una carpeta adentro con su nombre.</li>
            <li>Activa la revisión y entran solos aquí, ya con su tema.</li>
          </ol>
          <button type="button" className="btn dark" disabled={busy || uploading} onClick={() => void folders()}>{busy ? 'Un momento…' : 'Crear mis carpetas en Drive'}</button>
          <DriveAuto />
        </details>
      </details>

      {!clips && !error && <div className="skeleton" />}
      {clips && clips.length > 0 && (
        <ClipWall clips={all as Clip[]} theme={theme} onTheme={setTheme} picked={picked} onPick={setPicked} onSee={(c) => void watch(c)} />
      )}
      {clips && <p className="muted gal-more"><Link to="/centro/biblioteca">Ver por proyecto, renombrar o archivar</Link></p>}
      {picked.length > 0 && <div className="gal-space" />}

      {picked.length > 0 && createPortal(
        <div className="gal-bar" role="region" aria-label="Lo que escogiste">
          <div><b>{picked.length === 1 ? '1 video' : `${picked.length} videos`}</b><small>{fmtDur(secs)} en total</small><button type="button" onClick={() => setPicked([])}>Quitar</button></div>
          <button type="button" className="btn ghost" disabled={busy} onClick={() => setSheet('tema')}>Poner tema</button>
          <button type="button" className="btn pink" disabled={busy} onClick={askVideo}>Hacer un video</button>
        </div>,
        document.body
      )}
      {sheet && createPortal(
        <div className="gal-back" role="dialog" aria-modal="true" aria-label={sheet === 'tema' ? 'Poner tema' : 'Hacer un video'} onClick={(e) => e.target === e.currentTarget && setSheet('')}>
          <div className="gal-sheet form">
            {sheet === 'tema' ? (
              <>
                <h2>¿De qué son?</h2>
                <div className="chips">{choices.map((t) => <button key={t} type="button" className="chip-btn" disabled={busy} onClick={() => void putTheme(t)}>{t}</button>)}</div>
                <label>Otro tema<input value={fresh} maxLength={40} onChange={(e) => setFresh(e.target.value)} placeholder="Escríbelo aquí" /></label>
                {fresh.trim() && <button type="button" className="btn dark" disabled={busy} onClick={() => void putTheme(fresh)}>Usar «{cleanTheme(fresh, known)}»</button>}
              </>
            ) : (
              <>
                <h2>Un video con {picked.length === 1 ? '1 toma' : `${picked.length} tomas`}</h2>
                <label>Nombre del video<input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></label>
                <p className="muted">Salen en el orden en que las tocaste. En el editor puedes moverlas, cortarlas o sumar más.</p>
                <button type="button" className="btn pink" disabled={busy} onClick={() => void makeVideo()}>{busy ? 'Abriendo…' : 'Abrir en el editor'}</button>
              </>
            )}
            <button type="button" className="btn ghost" onClick={() => setSheet('')}>Cancelar</button>
          </div>
        </div>,
        document.body
      )}
      {(see || (busy && !sheet)) && createPortal(
        <div className="gal-back" role="dialog" aria-modal="true" aria-label={see?.name ?? 'Abriendo'} onClick={(e) => e.target === e.currentTarget && closeSee()}>
          <div className="gal-sheet">
            {see ? <><video src={see.url} controls autoPlay playsInline /><button type="button" className="btn dark" onClick={closeSee}>Cerrar</button></> : <p>Un momento…</p>}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
