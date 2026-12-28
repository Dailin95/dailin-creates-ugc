import { SALE } from '../lib/edicion';
import { fillThumbs } from '../lib/thumbs';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FindAll } from '../components/Palette';
import { matches } from '../lib/match';
import { supabase } from '../lib/supabase';
import { getClip } from '../lib/clipcache';
import { DriveAuto } from '../components/DriveAuto';
import { folderName, confirmPick, connectDrive, driveConnected, driveInfo, driveThumb, ensureProjectFolder, pickFromDrive, restoreDrive, takePicked, trashDriveFile, uploadFile, type Picked } from '../lib/drive';
import { autoName, fmtDur, fmtSize, isLowRes, readMeta } from '../lib/clipmeta';
import { CLIP_TYPES, clipType } from '../lib/cliptype';
import { useToast } from '../lib/toast';
import { extraCopies, findDuplicate, missingNumbers, originalName } from '../lib/dupes';
import { renameProject } from '../lib/projectLink';
import { guessTheme } from '../lib/themes';
import './library.css';
import './terminados.css';
import { toSrt, transcribeDriveClip, type Transcript } from '../lib/transcribe';

type Clip = {
  id: string;
  kind: string;
  filename: string | null;
  project_name: string | null;
  duration_seconds: number | null;
  size_bytes: number | null;
  width: number | null;
  height: number | null;
  drive_file_id: string | null;
  drive_web_link: string | null;
  thumbnail: string | null;
  shot_at: string | null;
  notes: string | null;
  transcript: Transcript | null;
  clip_type: string | null;
  archived_at: string | null;
  is_final?: boolean;
};

type Job = { name: string; state: 'pending' | 'working' | 'done' | 'error'; progress: number; message?: string };

const NONE = 'Sin proyecto';
const defaultName = () => `Clips del ${new Date().toLocaleDateString('es', { day: 'numeric', month: 'short' })}`;

export function Library() {
  const toast = useToast();
  const [clips, setClips] = useState<Clip[] | null>(null);
  const [project, setProject] = useState('');
  const [connected, setConnected] = useState(driveConnected());
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState('');
  const [upError, setUpError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [failed, setFailed] = useState<File[]>([]);
  // Una sola carpeta abierta a la vez; al entrar, todas cerradas.
  const [group, setGroup] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const shownDetail = useRef('');
  const upCard = useRef<HTMLDivElement>(null);
  // Ver el video aquí mismo: se baja de Drive al tocar «Ver video».
  const [play, setPlay] = useState<{ id: string; url: string } | null>(null);
  const [loadingPlay, setLoadingPlay] = useState('');
  async function watch(c: Clip) {
    if (!c.drive_file_id) return;
    setLoadingPlay(c.id);
    try {
      if (!driveConnected()) await connectDrive();
      const url = URL.createObjectURL(await getClip(c.drive_file_id, c.kind === 'photo' ? 'image/jpeg' : 'video/mp4'));
      setPlay((p) => {
        if (p) URL.revokeObjectURL(p.url);
        return { id: c.id, url };
      });
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setLoadingPlay('');
    }
  }
  /** Pone el nombre del proyecto arriba: lo que subas o traigas de Drive entra a ese mismo proyecto. */
  function addTo(g: string) {
    setProject(g);
    upCard.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    toast(`Lo que subas o traigas de Drive entra a «${g}»`);
  }
  const [showOld, setShowOld] = useState(false);
  const [busy, setBusy] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [view, setView] = useState<'tipo' | 'proyecto'>('proyecto');
  const [params] = useSearchParams();
  const [q, setQ] = useState(() => params.get('q') ?? '');
  const [lang, setLang] = useState<'spanish' | 'english'>('spanish');

  const load = useCallback(async () => {
    const { data, error: e } = await supabase
      .from('media_assets')
      .select('id,kind,filename,project_name,duration_seconds,size_bytes,width,height,drive_file_id,drive_web_link,thumbnail,shot_at,notes,transcript,clip_type,archived_at,is_final')
      .not('drive_file_id', 'is', null)
      .order('shot_at', { ascending: false, nullsFirst: false });
    if (e) setError(e.message);
    // Los terminados viven en su propia pantalla.
    setClips(((data as Clip[] | null) ?? []).filter((c) => !c.is_final));
  }, []);

  // Clips traídos de Drive sin miniatura: se saca una al abrir su proyecto.
  const bare = clips?.filter((c) => c.project_name === open && c.kind !== 'photo' && !c.thumbnail && c.drive_file_id && !c.archived_at) ?? [];
  useEffect(() => {
    if (!open || !bare.length) return undefined;
    const stop = { now: false };
    void fillThumbs(bare.map((c) => ({ id: c.id, drive: c.drive_file_id!, name: c.filename ?? '' })), (id, thumbnail) => setClips((l) => l && l.map((c) => (c.id === id ? { ...c, thumbnail } : c))), stop);
    return () => {
      stop.now = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, connected, clips === null]);

  useEffect(() => {
    void load();
    // Al abrir la app, Drive se reconecta unos instantes después: sin esto seguía pidiendo «Conectar Drive».
    void restoreDrive().then((ok) => ok && setConnected(true));
    const b = takePicked();
    if (b && 'error' in b) setUpError(b.error);
    else if (b) void bring(b.ok);
    // `bring` solo corre una vez, al volver de Google.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const projects = Array.from(new Set((clips ?? []).map((c) => c.project_name).filter((p): p is string => Boolean(p))));

  const more = useRef<File[]>([]);
  const [waiting, setWaiting] = useState(0);

  async function connect() {
    setError('');
    try {
      await connectDrive();
      setConnected(true);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function onFiles(list: File[]) {
    if (list.length === 0) return setUpError('No llegó ningún archivo. Si están en iCloud, ábrelos primero en Fotos para que bajen y elígelos otra vez.');
    // Mientras sube algo, lo nuevo espera su turno: antes no hacía nada.
    if (uploading) {
      more.current.push(...list);
      setWaiting(more.current.length);
      return;
    }
    // Sin nombre también se suben: nunca se pierde lo que ya elegiste.
    const name = project.trim() || defaultName();
    setProject(name);
    setUpError('');
    setFailed([]);
    setUploading(true);
    try {
      await send(list, name);
      while (more.current.length) {
        const next = more.current.splice(0);
        setWaiting(0);
        await send(next, name);
      }
    } finally {
      setUploading(false);
    }
  }

  /** Agrega al proyecto lo elegido en Drive. No copia ni mueve nada: los archivos se quedan donde están. */
  async function bring(p: Picked) {
    let name = p.project || defaultName();
    setProject(name);
    setUploading(true);
    setJobs(p.ids.map((_, i) => ({ name: `Archivo ${i + 1}`, state: 'pending', progress: 0 })));
    const set = (i: number, patch: Partial<Job>) => setJobs((js) => js.map((j, k) => (k === i ? { ...j, ...patch } : j)));
    try {
      await confirmPick(p.code);
      setConnected(true);
      const { data: had, error: e0 } = await supabase.from('media_assets').select('drive_file_id').in('drive_file_id', p.ids);
      if (e0) throw new Error(e0.message);
      const known = new Set((had ?? []).map((x: { drive_file_id: string }) => x.drive_file_id));
      const infos = await Promise.all(p.ids.map((id) => driveInfo(id).catch(() => null)));
      // Sin nombre escrito: el proyecto se llama como la carpeta de Drive donde estaban.
      if (!p.project) {
        const fn = await folderName(infos.find((f) => f?.parents?.length)?.parents?.[0]);
        if (fn && fn !== 'My Drive' && fn !== 'Mi unidad') {
          name = fn;
          setProject(fn);
        }
      }
      // En orden de nombre (IMG_6008, IMG_6009…), que es el orden en que se grabaron.
      const order = infos.map((f, i) => ({ f, i })).sort((a, b) => (a.f?.name ?? '~').localeCompare(b.f?.name ?? '~', 'es', { numeric: true }));
      setJobs(order.map(({ f }, i) => ({ name: f?.name ?? `Archivo ${i + 1}`, state: 'pending', progress: 0 })));
      const start = Math.min(...order.map(({ f }) => (f?.createdTime ? Date.parse(f.createdTime) : Date.now())));
      let bad = 0;
      for (let i = 0; i < order.length; i++) {
        const f = order[i].f;
        if (!f || !/^(video|image)\//.test(f.mimeType)) {
          bad++;
          set(i, { state: 'error', message: f ? 'no es un video ni una foto' : 'no se pudo abrir' });
          continue;
        }
        const same = findDuplicate(clips ?? [], f.name, f.size ? Number(f.size) : null);
        if (known.has(f.id) || same) {
          set(i, { state: 'done', message: same ? `ya estaba en «${same.project_name ?? NONE}»` : 'ya estaba en la Biblioteca' });
          continue;
        }
        set(i, { state: 'working', progress: 0.5 });
        const m = f.videoMediaMetadata ?? f.imageMediaMetadata;
        const ms = Number(f.videoMediaMetadata?.durationMillis);
        const { error: e } = await supabase.from('media_assets').insert({
          kind: f.mimeType.startsWith('image/') ? 'photo' : 'video',
          bucket: 'raw-media',
          path: `drive:${f.id}`,
          filename: f.name,
          mime_type: f.mimeType,
          size_bytes: f.size ? Number(f.size) : null,
          duration_seconds: ms > 0 ? ms / 1000 : null,
          width: m?.width ?? null,
          height: m?.height ?? null,
          drive_file_id: f.id,
          drive_web_link: f.webViewLink ?? null,
          thumbnail: await driveThumb(f.thumbnailLink),
          project_name: name,
          theme: p.theme ?? guessTheme(name),
          title: f.name,
          shot_at: new Date(start + i * 1000).toISOString()
        });
        if (e) {
          bad++;
          set(i, { state: 'error', message: e.message });
        } else set(i, { state: 'done', progress: 1, message: 'agregado' });
      }
      if (bad) setUpError(`${bad === 1 ? 'Un archivo no entró' : `${bad} archivos no entraron`}. Elígelos otra vez con «Traer de Drive».`);
      finish(name, order.length - bad, bad);
      await load();
    } catch (e) {
      setJobs([]);
      setUpError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }

  async function send(list: File[], name: string) {
    const files = [...list].sort((a, b) => a.lastModified - b.lastModified);
    const lost: File[] = [];
    setJobs(files.map((f) => ({ name: f.name, state: 'pending', progress: 0 })));
    const set = (i: number, patch: Partial<Job>) => setJobs((js) => js.map((j, k) => (k === i ? { ...j, ...patch } : j)));

    let folderId: string;
    try {
      if (!driveConnected()) await connectDrive();
      setConnected(true);
      folderId = await ensureProjectFolder(name);
    } catch (e) {
      setUpError((e as Error).message);
      setFailed(files);
      setJobs([]);
      return;
    }

    const already = (clips ?? []).filter((c) => c.project_name === name).length;
    // La pantalla no se apaga mientras sube: si el teléfono se bloquea, el navegador corta la subida.
    let lock: { release: () => Promise<void> } | null = null;
    try {
      lock = await (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen') ?? null;
    } catch { /* el teléfono no lo permite */ }
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      set(i, { state: 'working', progress: 0 });
      // Si ese mismo archivo ya está en el proyecto, no se sube dos veces.
      // Mismo nombre y mismo tamaño en cualquier proyecto: ya está, no se sube otra vez.
      const dup = findDuplicate(clips ?? [], f.name, f.size);
      if (dup) {
        set(i, { state: 'done', progress: 1, message: `Ya estaba en «${dup.project_name ?? NONE}», no lo subí otra vez` });
        continue;
      }
      try {
        const meta = await readMeta(f);
        const finalName = autoName(f, name, already + i + 1, meta);
        const up = await uploadFile(f, finalName, folderId, (p) => set(i, { progress: p }));
        const { error: e } = await supabase.from('media_assets').insert({
          kind: meta.kind,
          bucket: 'raw-media',
          path: `drive:${up.id}`,
          filename: finalName,
          mime_type: f.type || null,
          size_bytes: f.size,
          duration_seconds: meta.duration,
          width: meta.width || null,
          height: meta.height || null,
          drive_file_id: up.id,
          drive_web_link: up.webViewLink,
          thumbnail: meta.thumb,
          project_name: name,
          theme: guessTheme(name),
          title: finalName,
          notes: `Archivo original: ${f.name}`,
          shot_at: new Date(f.lastModified || Date.now()).toISOString()
        });
        if (e) throw new Error(e.message);
        set(i, { state: 'done', progress: 1, message: finalName });
      } catch (e) {
        lost.push(f);
        set(i, { state: 'error', message: (e as Error).message });
      }
    }
    void lock?.release().catch(() => undefined);
    setFailed(lost);
    finish(name, files.length - lost.length, lost.length);
    if (lost.length) setUpError(`${lost.length === 1 ? 'Un clip no subió' : `${lost.length} clips no subieron`}. Revisa tu internet y toca «Reintentar».`);
    await load();
  }

  /** Al terminar se quita la lista de lo que ya subió; si algo falló, solo queda eso. */
  function finish(name: string, ok: number, bad: number) {
    setJobs((js) => js.filter((j) => j.state === 'error'));
    if (ok === 0) return;
    toast(`${ok === 1 ? '1 clip guardado' : `${ok} clips guardados`} en «${name}»`);
    if (bad === 0) setProject('');
    setView('proyecto');
    setGroup(name);
  }

  async function rename(from: string) {
    const to = window.prompt('Nuevo nombre del proyecto', from === NONE ? '' : from)?.trim();
    if (!to || to === from || from === NONE) return;
    try {
      await renameProject(from, to);
      toast(`Ahora se llama «${to}»`);
      setGroup(to);
      await load();
    } catch {
      toast('No se pudo cambiar el nombre.', 'error');
    }
  }

  /** Guarda aparte las copias repetidas del proyecto (deja una de cada una). No borra nada de Drive. */
  async function dropCopies(name: string) {
    const extra = extraCopies((clips ?? []).filter((c) => (c.project_name ?? NONE) === name && !c.archived_at));
    if (!extra.length) return;
    const { error: e } = await supabase.from('media_assets').update({ archived_at: new Date().toISOString() }).in('id', extra.map((c) => c.id));
    if (e) return toast('No se pudo guardar. Prueba otra vez.', 'error');
    toast(`Quité ${extra.length} ${extra.length === 1 ? 'copia repetida' : 'copias repetidas'}. Quedan en Archivados por si acaso.`);
    await load();
  }

  async function archive(name: string, on: boolean) {
    const ids = (clips ?? []).filter((c) => (c.project_name ?? NONE) === name && Boolean(c.archived_at) !== on).map((c) => c.id);
    const { error: e } = await supabase.from('media_assets').update({ archived_at: on ? new Date().toISOString() : null }).in('id', ids);
    if (e) return toast('No se pudo guardar. Prueba otra vez.', 'error');
    toast(on ? `«${name}» archivado. Está abajo, en Archivados.` : `«${name}» volvió a la Biblioteca`);
    setGroup(null);
    await load();
  }

  async function transcribe(c: Clip) {
    if (!c.drive_file_id) return;
    setError('');
    const setStatus = (t: string) => setBusy((b) => ({ ...b, [c.id]: t }));
    try {
      if (!driveConnected()) await connectDrive();
      setConnected(true);
      setStatus('Empezando…');
      const t = await transcribeDriveClip(c.drive_file_id, lang, setStatus);
      const { error: e } = await supabase.from('media_assets').update({ transcript: t }).eq('id', c.id);
      if (e) throw new Error(e.message);
      await load();
      setOpen(c.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy((b) => {
        const n = { ...b };
        delete n[c.id];
        return n;
      });
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setError('No pude copiar. Mantén presionado el texto para copiarlo.');
    }
  }

  async function remove(c: Clip) {
    if (!confirm(`¿Quitar "${c.filename}"? Se manda a la papelera de tu Drive.`)) return;
    try {
      if (c.drive_file_id) {
        if (!driveConnected()) await connectDrive();
        await trashDriveFile(c.drive_file_id);
      }
      const { error: e } = await supabase.from('media_assets').delete().eq('id', c.id);
      if (e) throw new Error(e.message);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function setType(c: Clip, v: string) {
    const { error: e } = await supabase.from('media_assets').update({ clip_type: v || null }).eq('id', c.id);
    if (e) return setError(e.message);
    setClips((cs) => (cs ?? []).map((x) => (x.id === c.id ? { ...x, clip_type: v || null } : x)));
  }

  const needle = q.trim().toLowerCase();
  const live = (clips ?? []).filter((c) => !c.archived_at);
  const old = Array.from(new Set((clips ?? []).filter((c) => c.archived_at).map((c) => c.project_name ?? NONE)));
  const shown = live.filter((c) => !needle || matches(`${c.filename ?? ''} ${c.project_name ?? ''} ${c.notes ?? ''} ${c.transcript?.text ?? ''}`, q));
  const typeLabel = (c: Clip) => CLIP_TYPES.find((t) => t.id === clipType(c))?.label ?? 'Por ordenar';
  const groupOf = (c: Clip) => (view === 'tipo' ? typeLabel(c) : c.project_name ?? NONE);
  const groups =
    view === 'tipo'
      ? [...CLIP_TYPES.map((t) => t.label), 'Por ordenar'].filter((l) => shown.some((c) => typeLabel(c) === l))
      : Array.from(new Set(shown.map((c) => c.project_name ?? NONE)));

  return (
    <>
      <h1 className="h1">Biblioteca de material</h1>
      <p className="lead">
        Sube tus grabaciones. Se guardan en el Drive de la cuenta UGC y se ordenan por proyecto o por tipo de toma.
      </p>

      {error && <div className="error">{error}</div>}

      <Link className="btn ghost small" style={{ marginBottom: 14 }} to="/centro/terminados">★ Videos terminados</Link>

      <div className="card form" ref={upCard}>
        <h2>Subir clips</h2>
        {!connected && (
          <>
            <p className="muted">Primero conecta el Drive de dailincreatesugc1@gmail.com. La app solo ve lo que ella misma sube.</p>
            <button className="btn dark" onClick={() => void connect()}>
              Conectar Drive
            </button>
          </>
        )}
        {connected && (
          <>
            <label>
              Nombre del video (opcional)
              <input list="proyectos" value={project} onChange={(e) => setProject(e.target.value)} placeholder="Ejemplo: Wynwood" disabled={uploading} />
              <datalist id="proyectos">
                {projects.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </label>
            <label className="btn pink" style={{ cursor: 'pointer', width: '100%' }}>
              {uploading ? 'Sumar más' : 'Elegir videos o fotos'}
              <input
                type="file"
                accept="video/*,image/*"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => {
                  const picked = Array.from(e.target.files ?? []);
                  e.target.value = '';
                  void onFiles(picked);
                }}
              />
            </label>
            <button type="button" className="btn ghost" style={{ width: '100%' }} disabled={uploading} hidden={SALE} onClick={() => pickFromDrive(project.trim())}>
              Traer de Drive
            </button>
            <DriveAuto />
            <p className="muted" hidden={SALE}>¿Ya los subiste a Drive? Elígelos aquí y entran al proyecto sin volver a subirlos. Se quedan en su misma carpeta.</p>
            <p className="muted">Al elegirlos, el iPhone puede tardar en prepararlos. Mantén esta pantalla abierta hasta ver ✓ en cada uno.</p>
          </>
        )}
        {waiting > 0 && <p className="muted" role="status">{waiting === 1 ? '1 archivo más espera' : `${waiting} archivos más esperan`} su turno.</p>}
        {upError && <div className="error" role="alert" style={{ marginTop: 12 }}>{upError}</div>}
        {failed.length > 0 && !uploading && (
          <button type="button" className="btn dark" onClick={() => void onFiles(failed)}>Reintentar ({failed.length})</button>
        )}
        {jobs.length > 0 && (
          <div className="list" style={{ marginTop: 12 }}>
            {jobs.map((j, i) => (
              <div className="row" key={i}>
                <span>{j.name}</span>
                <small>
                  {j.state === 'working' && `${Math.round(j.progress * 100)}%`}
                  {j.state === 'done' && `✓ ${j.message}`}
                  {j.state === 'error' && `Error: ${j.message}`}
                  {j.state === 'pending' && 'en cola'}
                </small>
              </div>
            ))}
          </div>
        )}
      </div>

      {live.length > 0 && (
        <div className="crud-tools">
          <div className="chips" role="group" aria-label="Ordenar">
            <button type="button" className={`chip-btn${view === 'tipo' ? ' on' : ''}`} aria-pressed={view === 'tipo'} onClick={() => { setView('tipo'); setGroup(null); }}>Por tipo</button>
            <button type="button" className={`chip-btn${view === 'proyecto' ? ' on' : ''}`} aria-pressed={view === 'proyecto'} onClick={() => { setView('proyecto'); setGroup(null); }}>Por proyecto</button>
          </div>
          <input className="crud-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre o por lo que dices" aria-label="Buscar clips" />
        </div>
      )}
      <FindAll q={q} />
      {live.length > 0 && shown.length === 0 && <div className="empty">Ningún clip coincide con tu búsqueda.</div>}

      {clips && clips.length === 0 && <div className="empty">Aún no hay material. Sube tu primera grabación arriba.</div>}

      {groups.map((g) => {
        const list = shown.filter((c) => groupOf(c) === g);
        const isOpen = group === g || needle !== '';
        const videos = list.filter((c) => c.kind === 'video').length;
        const c = isOpen ? list.find((x) => x.id === sel) : undefined;
        return (
          <section key={g} className="card lib-group">
            <button type="button" className="lib-head" aria-expanded={isOpen} onClick={() => { setGroup(isOpen ? null : g); setSel(null); }}>
              <span className="lib-stack">{list.slice(0, 3).map((x) => (x.thumbnail ? <img key={x.id} src={x.thumbnail} alt="" /> : <i key={x.id} />))}</span>
              <span className="lib-name"><b>{g}</b><small>{list.length === 1 ? '1 clip' : `${list.length} clips`}</small></span>
              <span className="lib-caret" aria-hidden="true">{isOpen ? '−' : '+'}</span>
            </button>
            {isOpen && (
              <>
                {g === 'Por ordenar' && view === 'tipo' && <p className="muted" style={{ margin: '10px 0 0' }}>Si hablas en el clip, transcríbelo y se ordena solo. Si no tiene voz, elige el tipo tú.</p>}
                {view === 'proyecto' && (
                  <div className="actions" style={{ marginTop: 12 }}>
                    {videos > 0 && g !== NONE && <Link className="btn pink small" to={`/centro/montaje?p=${encodeURIComponent(g)}`}>Llevar a Montaje</Link>}
                    {g !== NONE && <button type="button" className="btn ghost small" onClick={() => addTo(g)}>Sumar videos</button>}
                    {extraCopies(list).length > 0 && <button type="button" className="btn pink small" onClick={() => void dropCopies(g)}>Quitar {extraCopies(list).length} repetidos</button>}
                    <button type="button" className="btn ghost small" onClick={() => void rename(g)}>Cambiar nombre</button>
                    <button type="button" className="btn ghost small" onClick={() => void archive(g, true)}>Archivar</button>
                  </div>
                )}
                {view === 'proyecto' && (() => {
                  const n = list.filter((x) => x.kind === 'video' && isLowRes(x)).length;
                  return n > 0 ? <p className="low-note" style={{ margin: '12px 0 0' }}><span><b>{n === 1 ? '1 clip está' : `${n} clips están`} en baja calidad</b> y se {n === 1 ? 've borroso' : 'ven borrosos'} en el video. Suele pasar cuando llegan por WhatsApp o Messenger. Sube los originales desde Fotos con «Sumar videos».</span></p> : null;
                })()}
                {view === 'proyecto' && (() => {
                  const gaps = missingNumbers(list.map((x) => originalName(x).toUpperCase()));
                  return gaps.length > 0 ? (
                    <p className="muted" style={{ margin: '10px 0 0' }}>
                      Faltan en la serie de tu cámara: <b>{gaps.join(', ')}</b>. Si son videos de este proyecto, súbelos con «Sumar videos». Pueden ser fotos o tomas que borraste.
                    </p>
                  ) : null;
                })()}
                <div className="lib-grid">
                  {list.map((x) => (
                    <button key={x.id} type="button" className={`lib-clip${x.id === sel ? ' on' : ''}`} aria-pressed={x.id === sel} aria-label={x.filename ?? 'clip'} onClick={() => setSel(x.id === sel ? null : x.id)}>
                      {x.thumbnail ? <img src={x.thumbnail} alt="" loading="lazy" /> : <span>{x.filename}</span>}
                      {x.kind === 'video' && x.duration_seconds != null && <small>{fmtDur(x.duration_seconds)}</small>}
                      {x.kind === 'video' && isLowRes(x) && <em className="low-tag">Baja calidad</em>}
                    </button>
                  ))}
                </div>
                {c && (
                <div className="lib-detail" key={c.id} ref={(el) => { if (el && shownDetail.current !== c.id) { shownDetail.current = c.id; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }}>
                  <button type="button" className="lib-x" aria-label="Cerrar" onClick={() => { shownDetail.current = ''; setSel(null); }}>×</button>
                  <p className="muted" style={{ wordBreak: 'break-all' }}>
                    {c.filename}
                  </p>
                  <p className="muted">
                    {[c.kind === 'photo' ? 'foto' : fmtDur(c.duration_seconds), c.width && c.height ? `${c.width}×${c.height}` : '', fmtSize(c.size_bytes)]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <label className="muted" style={{ display: 'block' }}>
                    Tipo
                    <select value={c.clip_type ?? ''} onChange={(e) => void setType(c, e.target.value)}>
                      <option value="">Automático{clipType({ ...c, clip_type: null }) ? ` (${CLIP_TYPES.find((t) => t.id === clipType({ ...c, clip_type: null }))?.label})` : ''}</option>
                      {CLIP_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                    </select>
                  </label>
                  {play?.id === c.id && (c.kind === 'photo' ? <img src={play.url} alt="" style={{ width: '100%', borderRadius: 14 }} /> : <video src={play.url} controls autoPlay playsInline style={{ width: '100%', maxHeight: '60vh', borderRadius: 14, background: '#000' }} />)}
                  <div className="actions" style={{ flexWrap: 'wrap', marginTop: 10 }}>
                    {c.drive_file_id && play?.id !== c.id && (
                      <button className={`btn pink small${loadingPlay === c.id ? ' busy' : ''}`} disabled={Boolean(loadingPlay)} onClick={() => void watch(c)}>
                        {loadingPlay === c.id ? 'Cargando…' : c.kind === 'photo' ? 'Ver foto' : 'Ver video'}
                      </button>
                    )}
                    {c.drive_web_link && (
                      <a className="btn ghost small" href={c.drive_web_link} target="_blank" rel="noreferrer">
                        Abrir
                      </a>
                    )}
                    <button className="btn ghost small" onClick={() => void remove(c)}>
                      Quitar
                    </button>
                  </div>
                  {c.kind === 'video' && (
                    <div style={{ marginTop: 8 }}>
                      {busy[c.id] ? (
                        <p className="muted">{busy[c.id]}</p>
                      ) : c.transcript ? (
                        <button className="btn dark small" onClick={() => setOpen(open === c.id ? null : c.id)}>
                          {open === c.id ? 'Ocultar texto' : 'Ver texto y subtítulos'}
                        </button>
                      ) : (
                        <div className="lib-tr">
                          <select aria-label="Idioma del clip" value={lang} onChange={(e) => setLang(e.target.value as 'spanish' | 'english')}>
                            <option value="spanish">Español</option>
                            <option value="english">English</option>
                          </select>
                          <button className="btn dark small" onClick={() => void transcribe(c)}>
                            Transcribir
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                  {open === c.id && c.transcript && (
                    <div style={{ marginTop: 10 }}>
                      <p className="muted">
                        Transcrito en {c.transcript.language === 'english' ? 'English' : 'Español'} · {c.transcript.chunks.length} frases. Si salió casi vacío, cambia el idioma y toca Volver a transcribir.
                      </p>
                      <p style={{ fontSize: 14, lineHeight: 1.5 }}>{c.transcript.text || '(No se escuchó voz en este clip)'}</p>
                      <div className="actions" style={{ flexWrap: 'wrap' }}>
                        <button className="btn ghost small" onClick={() => void copy(c.transcript!.text)}>
                          Copiar texto
                        </button>
                        <button className="btn ghost small" onClick={() => void copy(toSrt(c.transcript!))}>
                          Copiar .srt
                        </button>
                        <select aria-label="Idioma del clip" value={lang} onChange={(e) => setLang(e.target.value as 'spanish' | 'english')}>
                          <option value="spanish">Español</option>
                          <option value="english">English</option>
                        </select>
                        <button className="btn ghost small" onClick={() => void transcribe(c)}>
                          Volver a transcribir ({lang === 'spanish' ? 'Español' : 'English'})
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                )}
              </>
            )}
          </section>
        );
      })}

      {old.length > 0 && (
        <section className="card lib-group">
          <button type="button" className="lib-head" aria-expanded={showOld} onClick={() => setShowOld(!showOld)}>
            <span className="lib-name"><b>Archivados</b><small>{old.length === 1 ? '1 proyecto' : `${old.length} proyectos`}</small></span>
            <span className="lib-caret" aria-hidden="true">{showOld ? '−' : '+'}</span>
          </button>
          {showOld && old.map((p) => (
            <div key={p} className="lib-old">
              <span>{p}</span>
              <button type="button" className="btn ghost small" onClick={() => void archive(p, false)}>Devolver</button>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
