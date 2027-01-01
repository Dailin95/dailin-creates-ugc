import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { SALE } from '../lib/edicion';
import { MiCuenta } from '../components/MiCuenta';
import './equipo.css';
import './overview.css';

type R = { id: string; title: string; url: string | null; platform: string; posted_on: string | null; views: number; likes: number | null; comments: number | null; saves: number | null; shares: number | null; next_step: string | null };
const EMPTY = { title: '', url: '', platform: 'Instagram', posted_on: '', views: '', likes: '', comments: '', saves: '', shares: '' };
const NUMS = [['views', 'Vistas'], ['likes', 'Me gusta'], ['comments', 'Comentarios'], ['saves', 'Guardados'], ['shares', 'Compartidos']] as const;
const n = (x: number) => x.toLocaleString('es');
const href = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);

export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length === 0 ? 0 : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function Resultados() {
  const toast = useToast();
  const [rows, setRows] = useState<R[] | null>(null);
  const [f, setF] = useState(EMPTY);
  const [form, setForm] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: e } = await supabase.from('video_results').select('id,title,url,platform,posted_on,views,likes,comments,saves,shares,next_step').order('views', { ascending: false });
    if (e) setError('No pude cargar tus resultados.');
    setRows((data ?? []) as R[]);
  }, []);
  useEffect(() => void load(), [load]);

  async function save() {
    if (!f.title.trim() || f.views === '') return toast('Escribe el título y las vistas.', 'error');
    const num = (v: string) => (v === '' ? null : Math.max(0, Math.round(Number(v))));
    const row = { title: f.title.trim(), url: f.url.trim() || null, platform: f.platform, posted_on: f.posted_on || null, views: num(f.views) ?? 0, likes: num(f.likes), comments: num(f.comments), saves: num(f.saves), shares: num(f.shares), updated_at: new Date().toISOString() };
    const { error: e } = editing ? await supabase.from('video_results').update(row).eq('id', editing) : await supabase.from('video_results').insert(row);
    if (e) return toast('No se pudo guardar', 'error');
    setF(EMPTY);
    setEditing(null);
    toast('Guardado');
    await load();
  }
  function startEdit(r: R) {
    const s = (v: number | null) => (v == null ? '' : String(v));
    setEditing(r.id);
    setForm(true);
    setF({ title: r.title, url: r.url ?? '', platform: r.platform, posted_on: r.posted_on ?? '', views: s(r.views), likes: s(r.likes), comments: s(r.comments), saves: s(r.saves), shares: s(r.shares) });
    requestAnimationFrame(() => document.querySelector('.res-add')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }
  async function remove(r: R) {
    if (!window.confirm(`¿Borrar «${r.title}»?`)) return;
    const { error: e } = await supabase.from('video_results').delete().eq('id', r.id);
    if (e) return toast('No se pudo borrar', 'error');
    await load();
  }
  async function ask(r: R, good: boolean) {
    const title = good ? `Nueva versión de lo que funcionó: ${r.title}` : `Rehacer con otro gancho: ${r.title}`;
    const { error: e } = await supabase.from('agent_packages').insert({ title: title.slice(0, 200), status: 'requested' });
    toast(e ? 'No se pudo pedir' : 'Pedido. El equipo lo trabaja en su próximo turno.', e ? 'error' : 'ok');
  }

  const all = rows ?? [];
  const mid = median(all.map((r) => r.views));
  const enough = all.length >= 4;
  const good = enough ? all.filter((r) => r.views > mid) : [];
  const low = enough ? all.filter((r) => r.views <= mid) : [];

  const card = (r: R, kind: 'good' | 'low' | 'none') => (
    <article key={r.id} className="card">
      <div className="eq-meta">
        <span className="chip">{r.platform}</span>
        {r.posted_on && <small>{new Date(`${r.posted_on}T00:00:00`).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })}</small>}
      </div>
      <p style={{ fontSize: 18, fontWeight: 700, margin: '10px 0 4px' }}>{r.url ? <a href={href(r.url)} target="_blank" rel="noreferrer">{r.title}</a> : r.title}</p>
      <p style={{ margin: 0 }}>{[`${n(r.views)} vistas`, r.saves != null && `${n(r.saves)} guardados`, r.shares != null && `${n(r.shares)} compartidos`, r.likes != null && `${n(r.likes)} me gusta`, r.comments != null && `${n(r.comments)} comentarios`].filter(Boolean).join(' · ')}</p>
      {r.next_step && <div className="eq-text" style={{ margin: '12px 0 0' }}><b>Siguiente paso:</b> {r.next_step}</div>}
      <div className="actions" style={{ flexWrap: 'wrap', marginTop: 12 }}>
        {kind !== 'none' && <button type="button" className="btn dark small" onClick={() => void ask(r, kind === 'good')}>{kind === 'good' ? 'Pedir otra parecida' : 'Pedir otro gancho'}</button>}
        <button type="button" className="btn ghost small" onClick={() => startEdit(r)}>Editar</button>
        <button type="button" className="btn ghost small" onClick={() => void remove(r)}>Borrar</button>
      </div>
    </article>
  );

  return (
    <div>
      <h1 className="h1">Resultados</h1>
      <p className="lead">Anota los números de tus videos publicados. Aquí ves cuáles funcionaron y qué hacer después.</p>
      {error && <div className="error">{error}</div>}

      {!SALE && <MiCuenta />}

      <details className="card form res-add" open={form} onToggle={(e) => setForm(e.currentTarget.open)}>
        <summary>{editing ? 'Editar video' : '+ Agregar un video'}</summary>
        <label>Título<input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
        <label>Enlace (opcional)<input value={f.url} inputMode="url" onChange={(e) => setF({ ...f, url: e.target.value })} /></label>
        <div className="grid" style={{ marginTop: 0 }}>
          <label>Red
            <select value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })}>
              {['Instagram', 'TikTok', 'YouTube', 'Pinterest'].map((p) => <option key={p}>{p}</option>)}
            </select>
          </label>
          <label>Fecha<input type="date" value={f.posted_on} onChange={(e) => setF({ ...f, posted_on: e.target.value })} /></label>
          {NUMS.map(([k, l]) => <label key={k}>{l}<input type="number" inputMode="numeric" min={0} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>)}
        </div>
        <div className="actions">
          <button type="button" className="btn dark small" onClick={() => void save()}>Guardar</button>
          {editing && <button type="button" className="btn ghost small" onClick={() => { setEditing(null); setF(EMPTY); }}>Cancelar</button>}
        </div>
      </details>

      {rows === null && <div className="skeleton" />}
      {rows && all.length === 0 && <div className="empty">Todavía no hay videos. Toca «Agregar un video».</div>}
      {all.length > 0 && !enough && (
        <>
          <p className="muted" style={{ marginBottom: 12 }}>Con 4 videos o más, la app separa los que funcionaron de los que no.</p>
          <div className="ov-cols">{all.map((r) => card(r, 'none'))}</div>
        </>
      )}
      {enough && (
        <div className="ov-cols">
          <section><h2 className="ov-h">Funcionaron</h2>{good.length ? good.map((r) => card(r, 'good')) : <div className="empty">Todos tienen vistas parecidas.</div>}</section>
          <section><h2 className="ov-h">Por mejorar</h2>{low.map((r) => card(r, 'low'))}</section>
        </div>
      )}
    </div>
  );
}
