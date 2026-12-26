import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { pieceToScript } from '../lib/pieceScript';
import { Link } from 'react-router-dom';

type P = { id: string; title: string; hook: string | null; story: string | null; script: string | null; status: string; hooks_alt: string | null; created_at: string; updated_at: string };

const DAY = 86_400_000;
const lines = (t: string | null) => (t ?? '').split('\n').map((x) => x.trim()).filter(Boolean);

export function Bandeja() {
  const [rows, setRows] = useState<P[]>([]);
  const [msg, setMsg] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [inq, setInq] = useState(0);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('studio_pieces')
      .select('id,title,hook,story,script,status,hooks_alt,created_at,updated_at')
      .neq('status', 'published')
      .eq('on_hold', false)
      .is('archived_at', null)
      .gte('updated_at', new Date(Date.now() - 14 * DAY).toISOString())
      .order('updated_at', { ascending: false });
    if (error) setMsg(error.message);
    else setRows((data ?? []) as P[]);
    setLoaded(true);
  }, []);

  useEffect(() => {
    void load();
    void supabase.from('inquiries').select('id', { count: 'exact', head: true }).eq('status', 'nueva').then(({ count }) => setInq(count ?? 0));
  }, [load]);

  const now = Date.now();
  const nuevas = rows.filter((r) => r.status === 'idea' && now - Date.parse(r.created_at) < 14 * DAY);
  const conGanchos = rows.filter((r) => r.status !== 'idea' || now - Date.parse(r.created_at) >= 14 * DAY).filter((r) => lines(r.hooks_alt).length > 0).slice(0, 12);

  async function accept(p: P) {
    const r = await pieceToScript(p);
    setMsg(r.msg);
    if (r.ok) await load();
  }

  async function discard(p: P) {
    if (!window.confirm(`¿Descartar «${p.title}»? Se borra de forma permanente.`)) return;
    const { error } = await supabase.from('studio_pieces').delete().eq('id', p.id);
    if (error) return setMsg(error.message);
    setRows((rs) => rs.filter((r) => r.id !== p.id));
    setMsg('Descartada.');
  }

  async function useHook(p: P, h: string) {
    const { error } = await supabase.from('studio_pieces').update({ hook: h }).eq('id', p.id);
    if (error) return setMsg(error.message);
    setRows((rs) => rs.map((r) => (r.id === p.id ? { ...r, hook: h } : r)));
    setMsg('Gancho actualizado.');
  }

  return (
    <div>
      <h1 className="h1">Bandeja</h1>
      <p className="lead">Lo nuevo de las últimas dos semanas. Al aceptar una idea se crea su guion, pasa a la etapa que toca y se suma a la próxima grabación.</p>
      {inq > 0 && (
        <Link to="/centro/solicitudes" className="card" style={{ padding: 14, display: 'block', borderLeft: '4px solid var(--pink, #FF4FA3)' }}>
          <b>{inq} solicitud{inq > 1 ? 'es' : ''} nueva{inq > 1 ? 's' : ''} de marcas</b>
          <p className="muted" style={{ margin: '4px 0 0' }}>Toca para verlas y responder.</p>
        </Link>
      )}
      {msg && <p className="muted">{msg}</p>}
      {loaded && nuevas.length === 0 && conGanchos.length === 0 && <p className="muted">No hay nada nuevo por revisar.</p>}

      {nuevas.length > 0 && <h2>Ideas nuevas ({nuevas.length})</h2>}
      {nuevas.map((p) => (
        <div key={p.id} className="card" style={{ padding: 14 }}>
          <b>{p.title}</b>
          {p.hook && <p>{p.hook}</p>}
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button className="btn pink small" onClick={() => void accept(p)}>Aceptar</button>
            <button className="btn ghost small" onClick={() => void discard(p)}>Descartar</button>
          </div>
        </div>
      ))}

      {conGanchos.length > 0 && <h2>Ganchos para probar</h2>}
      {conGanchos.map((p) => (
        <div key={p.id} className="card" style={{ padding: 14 }}>
          <b>{p.title}</b>
          <p className="muted">Gancho actual: {p.hook ?? 'sin gancho'}</p>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {lines(p.hooks_alt).slice(-3).map((h) => (
              <button key={h} className="btn ghost small" onClick={() => void useHook(p, h)}>Usar: {h.slice(0, 40)}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
