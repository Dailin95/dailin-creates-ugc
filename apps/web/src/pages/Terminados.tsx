import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { getClip } from '../lib/clipcache';
import { fmtDur, fmtSize } from '../lib/clipmeta';
import { FINAL_COLS, finalsWithEdit, type Final } from '../lib/edits';
import { norm } from '../lib/search';
import { useToast } from '../lib/toast';
import './terminados.css';

const nameOf = (f: Final) => f.title || f.filename || 'Video';
const day = (d: string) => new Date(d).toLocaleDateString('es', { day: 'numeric', month: 'long' });

/** Biblioteca de videos terminados: verlos, guardarlos en el teléfono y abrirlos en Montaje tal como quedaron. */
export function Terminados() {
  const toast = useToast();
  const [params] = useSearchParams();
  const [rows, setRows] = useState<Final[] | null>(null);
  const [edits, setEdits] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [old, setOld] = useState(false);
  const [play, setPlay] = useState<{ id: string; url: string; blob: Blob } | null>(null);
  const [busy, setBusy] = useState('');
  const url = useRef('');

  const load = useCallback(async () => {
    const [r, e] = await Promise.all([
      supabase.from('media_assets').select(FINAL_COLS).eq('is_final', true).order('created_at', { ascending: false }),
      finalsWithEdit()
    ]);
    if (r.error) return setError('No se pudieron cargar tus videos. Toca «Actualizar» arriba.');
    setRows((r.data ?? []) as Final[]);
    setEdits(e);
  }, []);
  useEffect(() => {
    void load();
    return () => URL.revokeObjectURL(url.current);
  }, [load]);
  // Llega desde el buscador con un video elegido.
  const want = params.get('v');
  useEffect(() => {
    if (want && rows) document.getElementById(`v-${want}`)?.scrollIntoView({ block: 'center' });
  }, [want, rows]);

  async function watch(f: Final) {
    if (!f.drive_file_id || busy) return;
    setBusy(f.id);
    setError('');
    try {
      const blob = await getClip(f.drive_file_id);
      URL.revokeObjectURL(url.current);
      url.current = URL.createObjectURL(blob);
      setPlay({ id: f.id, url: url.current, blob });
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy('');
  }

  async function toPhone(f: Final) {
    if (play?.id !== f.id) return;
    const file = new File([play.blob], f.filename ?? 'video.mp4', { type: 'video/mp4' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    const a = document.createElement('a');
    a.href = play.url;
    a.download = file.name;
    a.click();
  }

  async function change(f: Final, patch: Partial<Final>, ok: string) {
    const { error: e } = await supabase.from('media_assets').update(patch).eq('id', f.id);
    if (e) return toast('No se pudo guardar. Prueba otra vez.', 'error');
    toast(ok);
    await load();
  }
  function rename(f: Final) {
    const t = window.prompt('Nombre del video', nameOf(f))?.trim();
    if (t && t !== nameOf(f)) void change(f, { title: t }, 'Nombre cambiado');
  }

  const words = norm(q).split(/\s+/).filter(Boolean);
  const has = (f: Final) => words.every((w) => norm(`${f.title ?? ''} ${f.filename ?? ''} ${f.project_name ?? ''}`).includes(w));
  const now = (rows ?? []).filter((f) => !f.archived_at);
  const before = (rows ?? []).filter((f) => f.archived_at);
  const shown = (old ? before : now).filter(has);

  return (
    <>
      <h1 className="h1">Videos terminados</h1>
      <p className="lead">Todo lo que exportas en Montaje llega aquí solo, separado de tus clips.</p>
      {error && <div className="error" role="alert">{error}</div>}
      {rows === null && !error && <div className="skeleton" />}
      {rows && rows.length === 0 && <div className="empty">Aún no hay videos terminados. Exporta uno en Montaje y aparece aquí.</div>}

      {rows && rows.length > 0 && (
        <div className="crud-tools">
          <input className="crud-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar un video" aria-label="Buscar un video" />
          {before.length > 0 && (
            <div className="chips" role="group" aria-label="Cuáles ver">
              <button type="button" className={`chip-btn${!old ? ' on' : ''}`} aria-pressed={!old} onClick={() => setOld(false)}>Actuales <small>{now.length}</small></button>
              <button type="button" className={`chip-btn${old ? ' on' : ''}`} aria-pressed={old} onClick={() => setOld(true)}>Versiones anteriores <small>{before.length}</small></button>
            </div>
          )}
        </div>
      )}
      {rows && rows.length > 0 && shown.length === 0 && <div className="empty">{q ? 'Ningún video coincide.' : 'No hay videos en esta vista.'}</div>}

      <div className="tv-grid">
        {shown.map((f) => (
          <article key={f.id} id={`v-${f.id}`} className={`card tv${want === f.id ? ' found' : ''}`}>
            {play?.id === f.id ? (
              <video className="tv-screen" src={play.url} controls autoPlay playsInline />
            ) : (
              <button type="button" className="tv-screen" onClick={() => void watch(f)} aria-label={`Ver ${nameOf(f)}`}>
                {f.thumbnail && <img src={f.thumbnail} alt="" loading="lazy" />}
                <span>{busy === f.id ? '…' : '▶'}</span>
                {f.duration_seconds != null && <small>{fmtDur(f.duration_seconds)}</small>}
              </button>
            )}
            <div className="tv-info">
              <h2>{nameOf(f)}</h2>
              <p className="muted">{day(f.created_at)}{f.project_name && f.project_name !== nameOf(f) ? ` · ${f.project_name}` : ''}{f.width && f.height ? ` · ${f.width}×${f.height}` : ''}{f.size_bytes ? ` · ${fmtSize(f.size_bytes)}` : ''}</p>
              <Link className="btn pink small" to={`/centro/montaje?v=${f.id}`}>Arreglar en Montaje</Link>
              {!edits.has(f.id) && <p className="muted tv-note">Se hizo antes de que se guardaran las ediciones: se abre ya unido.</p>}
              {play?.id === f.id && <button type="button" className="btn dark small" onClick={() => void toPhone(f)}>Guardar en el teléfono</button>}
              <details>
                <summary>Más</summary>
                <div className="actions">
                  <button type="button" className="btn ghost small" onClick={() => rename(f)}>Cambiar nombre</button>
                  {f.drive_web_link && <a className="btn ghost small" href={f.drive_web_link} target="_blank" rel="noreferrer">Abrir en Drive</a>}
                  <button type="button" className="btn ghost small" onClick={() => void change(f, { archived_at: f.archived_at ? null : new Date().toISOString() }, f.archived_at ? 'Volvió a tus videos actuales' : 'Guardado en Versiones anteriores')}>{f.archived_at ? 'Devolver a actuales' : 'Mover a anteriores'}</button>
                </div>
                {f.drive_web_link && <p className="muted tv-note">El reproductor de Drive muestra una copia más borrosa. Para el video en su calidad completa: ▶ y «Guardar en el teléfono».</p>}
              </details>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
