import { SALE } from '../lib/edicion';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { recorded as announce } from '../lib/paquete';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { archivePiece, ARCHIVED, NOT_ARCHIVED } from '../lib/archive';
import { editScript, postUrl } from '../lib/post';
import { findSlots } from '../lib/slots';
import { ScriptBody } from './Scripts';

type Piece = { id: string; series_id: string | null; title: string; hook: string | null; cover_text: string | null; status: string; sort_order: number | null };
type Clip = { id: string; notes: string | null; filename: string | null; drive_web_link: string | null };
type Script = { id: string; title: string; hook: string | null; body: string; cta: string | null };

export function Grabar() {
  const toast = useToast();
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [clips, setClips] = useState<Clip[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const [p, s, c, ai] = await Promise.all([
      supabase.from('studio_pieces').select('id,series_id,title,hook,cover_text,status,sort_order').in('status', ['script', 'shoot', 'edit']).eq('on_hold', false).is('archived_at', null).order('sort_order'),
      supabase.from('scripts').select('id,title,hook,body,cta'),
      supabase.from('media_assets').select('id,notes,filename,drive_web_link').like('notes', 'Guion: %').order('created_at', { ascending: false }),
      supabase.from('studio_series').select('id').eq('kind', 'ai_series')
    ]);
    // Los episodios de la serie IA se producen en Series IA, no aquí.
    const aiIds = new Set((ai.data ?? []).map((x: { id: string }) => x.id));
    if (p.error) setMsg(p.error.message);
    else setPieces(((p.data ?? []) as Piece[]).filter((x) => !(x.series_id && aiIds.has(x.series_id))));
    if (!s.error) setScripts((s.data ?? []) as Script[]);
    if (!c.error) setClips((c.data ?? []) as Clip[]);
    setLoaded(true);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const scriptOf = (p: Piece) => scripts.find((s) => s.title === p.title);
  const clipsOf = (p: Piece) => clips.filter((c) => c.notes === `Guion: ${p.title}`);
  const pending = useMemo(() => pieces.filter((p) => p.status !== 'edit' && !done.includes(p.id)), [pieces, done]);
  const doneList = useMemo(() => pieces.filter((p) => done.includes(p.id) || p.status === 'edit'), [pieces, done]);

  async function mark(p: Piece, recorded: boolean) {
    // Grabado pasa a Edición; deshacer vuelve a Grabación.
    const { error } = await supabase.from('studio_pieces').update({ status: recorded ? 'edit' : 'shoot' }).eq('id', p.id);
    if (error) return setMsg(error.message);
    setMsg('');
    if (recorded) announce();
    setDone((d) => (recorded ? [...d, p.id] : d.filter((x) => x !== p.id)));
  }

  async function archive(p: Piece) {
    const ok = await archivePiece(p.id);
    toast(ok ? ARCHIVED : NOT_ARCHIVED, ok ? 'ok' : 'error');
    if (ok) setPieces((x) => x.filter((y) => y.id !== p.id));
  }

  const row = (p: Piece, i: number, isDone: boolean) => {
    const sc = scriptOf(p);
    const slots = findSlots(sc?.body);
    return (
      <div key={p.id} className="card" style={{ padding: 14, opacity: isDone ? 0.6 : 1 }}>
        <div className="row" style={{ cursor: 'pointer' }} onClick={() => setOpen(open === p.id ? null : p.id)}>
          <b>
            {i + 1}. {p.title}
          </b>
          <small>{isDone ? (clipsOf(p).length > 0 ? `grabado · ${clipsOf(p).length} video(s)` : 'grabado') : !sc ? 'sin guion' : slots.length > 0 ? `faltan ${slots.length} espacios` : 'listo'}</small>
        </div>
        {open === p.id && (
          <div>
            {p.hook && <p><b>Gancho:</b> {p.hook}</p>}
            {p.cover_text && <p><b>Portada:</b> {p.cover_text}</p>}
            {sc ? (
              <ScriptBody body={sc.body} cta={sc.cta} />
            ) : (
              <p className="muted">Esta pieza aún no tiene guion. Créalo desde Publicaciones con «Pasar a guion».</p>
            )}
            {clipsOf(p).length > 0 && (
              <p>
                <b>Video guardado:</b>{' '}
                {clipsOf(p).map((c) => (
                  SALE ? <Link key={c.id} to="/centro/biblioteca" style={{ marginRight: 10 }}>{c.filename ?? 'clip'}</Link> : <a key={c.id} href={c.drive_web_link ?? '#'} target="_blank" rel="noopener noreferrer" style={{ marginRight: 10 }}>
                    {c.filename ?? 'clip'}
                  </a>
                ))}
              </p>
            )}
            {slots.length > 0 && <div className="error">Rellena antes de grabar: {slots.join(', ')}. Se editan en Guiones.</div>}
          </div>
        )}
        <div className="actions" style={{ flexWrap: 'wrap', marginTop: 8 }}>
          {!isDone ? (
            <button className="btn dark small" onClick={() => void mark(p, true)}>Ya lo grabé</button>
          ) : (
            <button className="btn ghost small" onClick={() => void mark(p, false)}>Deshacer</button>
          )}
          {sc && <Link className="btn pink small" to={`/centro/teleprompter?s=${sc.id}&rec=1`}>Grabar con teleprompter</Link>}
          {sc && <Link className="btn ghost small" to={`/centro/teleprompter?s=${sc.id}`}>Solo leer</Link>}
          {(isDone || (sc && !slots.length)) && <Link className="btn dark small" to={`/centro/reutilizar?p=${p.id}${isDone ? '' : '&v=todo'}`}>{isDone ? 'Ver su post y carrusel' : 'Ver toma por toma'}</Link>}
          {sc ? <Link className="btn ghost small" to={editScript(sc.id)}>Editar guion</Link> : null}
          <Link className="btn ghost small" to={postUrl(p.id)}>Abrir ficha</Link>
          {!isDone && <button type="button" className="btn ghost small" aria-label={`Archivar ${p.title}`} onClick={() => void archive(p)}>Archivar</button>}
        </div>
      </div>
    );
  };

  return (
    <div>
      <h1 className="h1">Grabar</h1>
      <p className="lead">Las piezas que toca grabar, en orden. Al guardar el video desde la grabadora, la pieza pasa sola a Edición y aquí queda su enlace de Drive.</p>
      {pending.length > 1 && <Link className="btn pink" style={{ marginBottom: 16 }} to="/centro/sesion">Grabar varios seguidos</Link>}
      {msg && <p className="error">{msg}</p>}
      {loaded && pieces.length === 0 && <p className="muted">No hay piezas en etapa Guion o Grabación. Pasa una idea a guion desde Publicaciones o la Bandeja.</p>}
      {pending.map((p, i) => row(p, i, false))}
      {doneList.length > 0 && (
        <>
          <h2>Ya grabadas ({doneList.length})</h2>
          <p className="muted">Pasaron a Edición y su paquete (portada, post, carrusel e historias) se crea solo. Si alguna aún no la grabaste, toca «Deshacer» y vuelve a la lista de arriba.</p>
          {doneList.map((p, i) => row(p, i, true))}
        </>
      )}
    </div>
  );
}
