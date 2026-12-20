import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { connectDrive, driveConnected, ensureProjectFolder, trashDriveFile, uploadFile } from '../lib/drive';
import { autoName, fmtDur, fmtSize, readMeta } from '../lib/clipmeta';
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
};

type Job = { name: string; state: 'pending' | 'working' | 'done' | 'error'; progress: number; message?: string };

export function Library() {
  const [clips, setClips] = useState<Clip[] | null>(null);
  const [project, setProject] = useState('');
  const [connected, setConnected] = useState(driveConnected());
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [lang, setLang] = useState<'spanish' | 'english'>('spanish');

  const load = useCallback(async () => {
    const { data, error: e } = await supabase
      .from('media_assets')
      .select('id,kind,filename,project_name,duration_seconds,size_bytes,width,height,drive_file_id,drive_web_link,thumbnail,shot_at,notes,transcript')
      .not('drive_file_id', 'is', null)
      .order('shot_at', { ascending: false, nullsFirst: false });
    if (e) setError(e.message);
    setClips((data as Clip[] | null) ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const projects = Array.from(new Set((clips ?? []).map((c) => c.project_name).filter((p): p is string => Boolean(p))));

  async function connect() {
    setError('');
    try {
      await connectDrive();
      setConnected(true);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function onFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    const name = project.trim();
    if (!name) {
      setError('Escribe primero el nombre del proyecto (por ejemplo: microfono).');
      return;
    }
    setError('');
    const files = Array.from(list).sort((a, b) => a.lastModified - b.lastModified);
    setJobs(files.map((f) => ({ name: f.name, state: 'pending', progress: 0 })));
    const set = (i: number, patch: Partial<Job>) => setJobs((js) => js.map((j, k) => (k === i ? { ...j, ...patch } : j)));

    let folderId: string;
    try {
      if (!driveConnected()) await connectDrive();
      setConnected(true);
      folderId = await ensureProjectFolder(name);
    } catch (e) {
      setError((e as Error).message);
      setJobs([]);
      return;
    }

    const already = (clips ?? []).filter((c) => c.project_name === name).length;
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      set(i, { state: 'working', progress: 0 });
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
          title: finalName,
          shot_at: new Date(f.lastModified || Date.now()).toISOString()
        });
        if (e) throw new Error(e.message);
        set(i, { state: 'done', progress: 1, message: finalName });
      } catch (e) {
        set(i, { state: 'error', message: (e as Error).message });
      }
    }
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

  const shown = (clips ?? []).filter((c) => !filter || c.project_name === filter);
  const groups = Array.from(new Set(shown.map((c) => c.project_name ?? 'Sin proyecto')));

  return (
    <>
      <h1 className="h1">Biblioteca de material</h1>
      <p className="lead">
        Sube tus grabaciones. Se guardan en el Drive de la cuenta UGC, se ordenan por proyecto y se renombran solas con fecha, hora y duración.
      </p>

      {error && <div className="error">{error}</div>}

      <div className="card form">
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
              Proyecto
              <input list="proyectos" value={project} onChange={(e) => setProject(e.target.value)} placeholder="ej. microfono" />
              <datalist id="proyectos">
                {projects.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </label>
            <label className="btn pink" style={{ cursor: 'pointer', width: '100%' }}>
              Elegir videos o fotos
              <input
                type="file"
                accept="video/*,image/*"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => {
                  void onFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
            <label>
              Idioma para transcribir
              <select value={lang} onChange={(e) => setLang(e.target.value as 'spanish' | 'english')}>
                <option value="spanish">Español</option>
                <option value="english">English</option>
              </select>
            </label>
            <p className="muted">Mantén esta pantalla abierta mientras sube. Los videos pesados van directo a Drive, no a la app.</p>
          </>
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

      {projects.length > 1 && (
        <div className="actions" style={{ marginBottom: 12 }}>
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Todos los proyectos</option>
            {projects.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      )}

      {clips && clips.length === 0 && <div className="empty">Aún no hay material. Sube tu primera grabación arriba.</div>}

      {groups.map((g) => (
        <section key={g}>
          <h2 className="h1" style={{ fontSize: 24, margin: '18px 0 10px' }}>
            {g}
          </h2>
          <div className="grid">
            {shown
              .filter((c) => (c.project_name ?? 'Sin proyecto') === g)
              .map((c) => (
                <div className="card" key={c.id} style={{ padding: 12, margin: 0 }}>
                  {c.thumbnail ? (
                    <img src={c.thumbnail} alt="" style={{ width: '100%', borderRadius: 14, display: 'block' }} />
                  ) : (
                    <div className="empty" style={{ margin: 0 }}>
                      Sin miniatura
                    </div>
                  )}
                  <p className="muted" style={{ wordBreak: 'break-all' }}>
                    {c.filename}
                  </p>
                  <p className="muted">
                    {[c.kind === 'photo' ? 'foto' : fmtDur(c.duration_seconds), c.width && c.height ? `${c.width}×${c.height}` : '', fmtSize(c.size_bytes)]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <div className="actions">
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
                        <button className="btn dark small" onClick={() => void transcribe(c)}>
                          Transcribir
                        </button>
                      )}
                    </div>
                  )}
                  {open === c.id && c.transcript && (
                    <div style={{ marginTop: 10 }}>
                      <p className="muted">
                        Transcrito en {c.transcript.language === 'english' ? 'English' : 'Español'} · {c.transcript.chunks.length} frases. Si salió casi vacío, cambia el idioma arriba y toca Volver a transcribir.
                      </p>
                      <p style={{ fontSize: 14, lineHeight: 1.5 }}>{c.transcript.text || '(No se escuchó voz en este clip)'}</p>
                      <div className="actions" style={{ flexWrap: 'wrap' }}>
                        <button className="btn ghost small" onClick={() => void copy(c.transcript!.text)}>
                          Copiar texto
                        </button>
                        <button className="btn ghost small" onClick={() => void copy(toSrt(c.transcript!))}>
                          Copiar .srt
                        </button>
                        <button className="btn ghost small" onClick={() => void transcribe(c)}>
                          Volver a transcribir ({lang === 'spanish' ? 'Español' : 'English'})
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
          </div>
        </section>
      ))}
    </>
  );
}
