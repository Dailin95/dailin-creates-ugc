import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { addHook, addInspo, askTeam, dropResource, listInspo, type Inspo } from '../lib/inspo';
import { median } from './Resultados';
import './estratega.css';

type Row = { id: string; hook: string; url: string | null; views: number; times: number | null; mine: boolean; note: string };
const EMPTY = { url: '', hook: '', views: '', avg: '', note: '' };
const n = (x: number) => x.toLocaleString('es');
const link = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);

/** Lo que mejor funciona: tus videos y las inspiraciones que guardas, ordenados por cuánto superan lo normal. */
export function Estratega() {
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const [ins, res] = await Promise.all([listInspo(), supabase.from('video_results').select('id,title,url,views')]);
      const own = (res.data ?? []) as { id: string; title: string; url: string | null; views: number }[];
      const mid = median(own.map((r) => r.views));
      const all: Row[] = [
        ...ins.map((x: Inspo) => ({ id: x.id, hook: x.hook, url: x.url, views: x.views, times: x.avg ? x.views / x.avg : null, mine: false, note: x.note })),
        // Con menos de 4 videos no hay un «normal» confiable para comparar.
        ...own.map((r) => ({ id: r.id, hook: r.title, url: r.url, views: r.views, times: own.length >= 4 && mid ? r.views / mid : null, mine: true, note: '' }))
      ];
      all.sort((a, b) => (b.times ?? -1) - (a.times ?? -1) || b.views - a.views);
      setRows(all);
    } catch (e) {
      setError((e as Error).message);
      setRows([]);
    }
  }, []);
  useEffect(() => void load(), [load]);

  async function save() {
    if (!f.hook.trim()) return toast('Escribe el gancho: lo primero que dice o muestra el video.', 'error');
    setBusy(true);
    try {
      const num = (v: string) => Math.max(0, Math.round(Number(v) || 0));
      await addInspo({ hook: f.hook.trim().slice(0, 200), url: f.url.trim() ? link(f.url.trim()) : null, views: num(f.views), avg: num(f.avg), note: f.note.trim() });
      setF(EMPTY);
      toast('Inspiración guardada.');
      await load();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setBusy(false);
  }
  async function scripts(r: Row) {
    const ok = await askTeam(`Maya: 3 guiones en mi voz con la estructura de este gancho, sin copiarlo: «${r.hook.slice(0, 90)}»`);
    toast(ok ? 'Pedido. Los guiones llegan a Tu equipo en el próximo turno.' : 'No se pudo pedir.', ok ? 'ok' : 'error');
  }
  async function keep(r: Row) {
    try {
      await addHook(r.hook);
      toast('Guardado en tu Banco de ganchos.');
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }
  async function drop(r: Row) {
    if (!window.confirm('¿Borrar esta inspiración?')) return;
    try {
      await dropResource(r.id);
      await load();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }
  const best = rows?.find((r) => r.times != null && r.times >= 1.5);
  return (
    <div>
      <h1 className="h1">Estratega</h1>
      <p className="lead">Lo que mejor está funcionando, ordenado por cuánto supera lo normal.</p>
      {error && <div className="error">{error}</div>}
      {rows && (
        <div className="es-next">
          <b>Tu siguiente paso</b>
          <span>{best ? `Pide 3 guiones con la estructura de «${best.hook}».` : rows.length ? 'Anota las vistas y el promedio de la cuenta para saber qué despega de verdad.' : 'Guarda 3 videos que te gusten de tu nicho.'}</span>
        </div>
      )}
      <div className="es-cols">
        <section>
          <h2 className="ov-h">Lo que despega</h2>
          {rows === null && <div className="skeleton" />}
          {rows?.length === 0 && <div className="empty">Todavía no hay nada que comparar. Guarda una inspiración o anota tus números en <Link to="/centro/resultados">Resultados</Link>.</div>}
          {rows?.map((r, i) => (
            <article key={r.id} className="card es-item">
              <span className="es-n">{i + 1}</span>
              <div>
                <h3>{r.url ? <a href={link(r.url)} target="_blank" rel="noreferrer">{r.hook}</a> : r.hook}</h3>
                <p>{[r.mine ? 'Tuyo' : 'Inspiración', r.views ? `${n(r.views)} vistas` : '', r.times != null ? `${r.times.toFixed(1).replace('.', ',')} veces lo normal` : ''].filter(Boolean).join(' · ')}</p>
                {r.note && <p className="muted">{r.note}</p>}
                <div className="actions">
                  <button type="button" className="btn dark small" onClick={() => void scripts(r)}>Pedir 3 guiones</button>
                  <button type="button" className="btn ghost small" onClick={() => void keep(r)}>Guardar gancho</button>
                  {!r.mine && <button type="button" className="btn ghost small" onClick={() => void drop(r)}>Borrar</button>}
                </div>
              </div>
            </article>
          ))}
        </section>
        <section className="card form">
          <h2>Guardar una inspiración</h2>
          <p className="muted">Instagram y TikTok no dejan leer sus números solos: cópialos tú. Se guarda el enlace y el texto, no el video.</p>
          <label>Enlace<input type="url" inputMode="url" value={f.url} placeholder="Pega el enlace del reel" onChange={(e) => setF({ ...f, url: e.target.value })} /></label>
          <label>Gancho<input value={f.hook} maxLength={200} placeholder="Lo primero que dice o muestra" onChange={(e) => setF({ ...f, hook: e.target.value })} /></label>
          <div className="es-two">
            <label>Vistas<input type="number" min={0} inputMode="numeric" value={f.views} onChange={(e) => setF({ ...f, views: e.target.value })} /></label>
            <label>Promedio de la cuenta<input type="number" min={0} inputMode="numeric" value={f.avg} onChange={(e) => setF({ ...f, avg: e.target.value })} /></label>
          </div>
          <label>Por qué funciona (opcional)<textarea rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
          <button type="button" className="btn pink" disabled={busy || !f.hook.trim()} onClick={() => void save()}>Guardar</button>
        </section>
      </div>
    </div>
  );
}
