import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import './micuenta.css';

const FIELDS = [
  ['followers', 'Seguidores'], ['new_followers', 'Seguidores nuevos'], ['views', 'Vistas'], ['viewers', 'Personas que te vieron'],
  ['reels', 'Vistas de reels'], ['posts', 'Vistas de posts'], ['stories', 'Vistas de historias']
] as const;
type Key = (typeof FIELDS)[number][0];
type Stat = { id: string; taken_on: string; days: number } & Record<Key, number | null>;
const TYPES = [['reels', 'Reels'], ['posts', 'Posts'], ['stories', 'Historias']] as const;
const n = (x: number) => x.toLocaleString('es');
const day = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10); };

/** Los números de su Instagram. Cada vez que los trae queda guardada la fecha, y se comparan con la anterior. */
export function MiCuenta() {
  const toast = useToast();
  const [rows, setRows] = useState<Stat[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<Record<string, string>>({});
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('account_stats').select('id,taken_on,days,followers,new_followers,views,viewers,reels,posts,stories').order('taken_on', { ascending: false }).limit(12);
    setFailed(!!error);
    setRows((data ?? []) as Stat[]);
  }, []);
  useEffect(() => void load(), [load]);

  async function save() {
    const num = (k: string) => (f[k]?.trim() ? Math.round(Number(f[k])) : null);
    const row = { platform: 'Instagram', taken_on: f.taken_on || today(), days: 30, ...Object.fromEntries(FIELDS.map(([k]) => [k, num(k)])) };
    if (num('followers') == null || num('views') == null) return toast('Escribe al menos tus seguidores y tus vistas.', 'error');
    const { error } = await supabase.from('account_stats').upsert(row, { onConflict: 'owner_id,platform,taken_on' });
    if (error) return toast('No se pudo guardar.', 'error');
    setF({});
    setOpen(false);
    toast('Guardado');
    await load();
  }

  if (!rows) return <div className="skeleton" />;
  const a = rows[0];
  const b = rows[1];
  const total = a ? TYPES.reduce((s, [k]) => s + (a[k] ?? 0), 0) : 0;
  const top = a && total ? [...TYPES].sort((x, y) => (a[y[0]] ?? 0) - (a[x[0]] ?? 0))[0] : null;
  const diff = (k: Key) => (a?.[k] != null && b?.[k] != null ? a[k] - b[k] : null);
  return (
    <section className="card cuenta" aria-label="Tu Instagram">
      <div className="in-head"><h2>Tu Instagram</h2>{a && <small>Últimos {a.days} días · {day(a.taken_on)}</small>}</div>
      {failed && <p>No pude cargar tus números. Revisa tu internet.</p>}
      {!a && !failed && <p className="muted">Todavía no hay números. Están en tu panel de Instagram, en «Rendimiento».</p>}
      {a && (
        <dl className="cu-nums">
          {FIELDS.slice(0, 4).filter(([k]) => a[k] != null).map(([k, l]) => {
            const d = diff(k);
            return <div key={k}><dt>{l}</dt><dd>{k === 'new_followers' && a[k]! > 0 ? '+' : ''}{n(a[k]!)}</dd>{d != null && <span>{d === 0 ? 'Igual que' : `${d > 0 ? '+' : ''}${n(d)} desde`} el {day(b.taken_on).replace(/ \d{4}$/, '')}</span>}</div>;
          })}
        </dl>
      )}
      {a && top && (
        <>
          <p className="cu-top">De cada 100 vistas, <b>{Math.round(((a[top[0]] ?? 0) / total) * 100)}</b> vienen de tus {top[1].toLowerCase()}.</p>
          <ul className="cu-types">
            {TYPES.map(([k, l]) => <li key={k}><span>{l}</span><i style={{ width: `${((a[k] ?? 0) / total) * 100}%` }} /><b>{n(a[k] ?? 0)}</b></li>)}
          </ul>
        </>
      )}
      <button type="button" className="btn ghost small" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Cerrar' : 'Poner números nuevos'}</button>
      {open && (
        <div className="form cu-form">
          <label>Fecha<input type="date" value={f.taken_on ?? today()} onChange={(e) => setF({ ...f, taken_on: e.target.value })} /></label>
          {FIELDS.map(([k, l]) => <label key={k}>{l}<input type="number" inputMode="numeric" value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>)}
          <button type="button" className="btn dark" onClick={() => void save()}>Guardar mis números</button>
        </div>
      )}
    </section>
  );
}
