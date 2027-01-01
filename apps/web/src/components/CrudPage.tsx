import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { matches } from '../lib/match';
import { FindAll } from './Palette';
import { Pager, usePages } from './Pager';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';

export type Field = {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'date' | 'datetime' | 'number' | 'select' | 'brand';
  options?: readonly (readonly [string, string])[];
  required?: boolean;
  defaultValue?: string;
};

export type Row = Record<string, unknown> & { id: string };

export type CrudConfig = {
  table: string;
  title: string;
  lead: string;
  newLabel: string;
  empty: string;
  fields: Field[];
  order: { column: string; ascending: boolean };
  /** Columna de estado editable desde la lista */
  statusKey?: string;
  statusOptions?: readonly (readonly [string, string])[];
  /** Columna booleana con casilla "hecho" */
  doneKey?: string;
  doneLabel?: string;
  /** Columna que hace de título (por defecto 'title') */
  titleKey?: string;
  /** Campos mostrados como detalle en cada fila (además del título) */
  show: string[];
  /** Filtro por chips sobre el valor de una columna, y buscador de texto */
  filter?: { key: string; options: readonly (readonly [string, string])[]; /** El grupo sale de la fila, no de una columna. Sin «Todo»: abre en el primero. */ of?: (r: Row) => string };
  /** Texto largo que se abre al tocarlo, con su botón de copiar. */
  fold?: string;
  /** Columna con un enlace: sale como botón «Abrir». */
  linkKey?: string;
  search?: boolean;
  /** Botones que llevan a otra pantalla con esta fila (ej. «Cotizar»). */
  /** Pantalla corta: el botón va junto al título, la lista va por páginas y no hay aviso de vacío. */
  tight?: boolean;
  links?: (r: Row) => { label: string; to: string }[];
};

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));

function toInput(f: Field, v: unknown): string {
  if (v === null || v === undefined) return f.defaultValue ?? '';
  if (f.type === 'datetime') {
    const d = new Date(String(v));
    if (Number.isNaN(d.getTime())) return '';
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  }
  return String(v);
}

function toDb(f: Field, v: string): unknown {
  const t = v.trim();
  if (t === '') return f.defaultValue !== undefined && f.required ? f.defaultValue : null;
  if (f.type === 'number') return Number(t);
  if (f.type === 'datetime') return new Date(t).toISOString();
  return t;
}

function display(f: Field, v: unknown, brands: Map<string, string>): string {
  if (v === null || v === undefined || v === '') return '';
  if (f.type === 'brand') return brands.get(String(v)) ?? '';
  if (f.type === 'select') return f.options?.find(([k]) => k === v)?.[1] ?? str(v);
  if (f.type === 'datetime') return new Date(String(v)).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' });
  if (f.type === 'date') return new Date(`${String(v)}T00:00:00`).toLocaleDateString('es', { dateStyle: 'medium' });
  return str(v);
}

export function CrudPage({ cfg, top }: { cfg: CrudConfig; top?: ReactNode }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [brands, setBrands] = useState<Map<string, string>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [chip, setChip] = useState(cfg.filter?.of ? cfg.filter.options[0][0] : 'all');
  const toast = useToast();
  const groupOf = (r: Row) => cfg.filter?.of?.(r) ?? str(r[cfg.filter?.key ?? '']);
  const [q, setQ] = useState('');

  const blank = useCallback(() => {
    const v: Record<string, string> = {};
    for (const f of cfg.fields) v[f.key] = f.defaultValue ?? '';
    return v;
  }, [cfg.fields]);

  // «+ Nueva idea» del menú abre el formulario directo.
  const fresh = useSearchParams()[0].get('nueva');
  useEffect(() => {
    if (!fresh) return;
    setValues(blank());
    setEditing(null);
    setOpen(true);
  }, [fresh, blank]);

  const load = useCallback(async () => {
    const { data, error: e } = await supabase
      .from(cfg.table)
      .select('*')
      .order(cfg.order.column, { ascending: cfg.order.ascending });
    if (e) setError('No se pudo cargar la información.');
    else setRows(data as Row[]);
    if (cfg.fields.some((f) => f.type === 'brand')) {
      const b = await supabase.from('brands').select('id,name').order('name');
      if (b.data) setBrands(new Map((b.data as { id: string; name: string }[]).map((x) => [x.id, x.name])));
    }
  }, [cfg]);

  useEffect(() => {
    setValues(blank());
    setEditing(null);
    setOpen(false);
    setRows(null);
    void load();
  }, [cfg, blank, load]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const payload: Record<string, unknown> = {};
    for (const f of cfg.fields) payload[f.key] = toDb(f, values[f.key] ?? '');
    const res = editing
      ? await supabase.from(cfg.table).update(payload).eq('id', editing)
      : await supabase.from(cfg.table).insert(payload);
    if (res.error) {
      setError('No se pudo guardar. Revisa los campos.');
      return;
    }
    setValues(blank());
    setEditing(null);
    setOpen(false);
    await load();
  }

  function edit(r: Row) {
    const v: Record<string, string> = {};
    for (const f of cfg.fields) v[f.key] = toInput(f, r[f.key]);
    setValues(v);
    setEditing(r.id);
    setOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function patch(id: string, change: Record<string, unknown>) {
    setRows((rs) => rs?.map((r) => (r.id === id ? { ...r, ...change } : r)) ?? rs);
    const { error: err } = await supabase.from(cfg.table).update(change).eq('id', id);
    if (err) {
      setError('No se pudo actualizar.');
      await load();
    }
  }

  async function remove(r: Row) {
    if (!window.confirm(`¿Borrar "${str(r[cfg.titleKey ?? 'title'])}"? No se puede deshacer.`)) return;
    const { error: err } = await supabase.from(cfg.table).delete().eq('id', r.id);
    if (err) setError('No se pudo borrar.');
    await load();
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast('Copiado');
    } catch {
      toast('No pude copiar. Mantén presionado el texto para copiarlo.', 'error');
    }
  }

  const byKey = new Map(cfg.fields.map((f) => [f.key, f]));
  const shown = (rows ?? []).filter((r) => {
    // Con grupos propios, buscar mira en todos: lo que no es de ninguno no sale.
    if (cfg.filter?.of ? !groupOf(r) || (!q.trim() && groupOf(r) !== chip) : cfg.filter && chip !== 'all' && groupOf(r) !== chip) return false;
    if (q.trim() && !matches(`${str(r[cfg.titleKey ?? 'title'])} ${[...cfg.show, cfg.fold ?? '', cfg.linkKey ?? ''].map((k) => str(r[k])).join(' ')}`, q)) return false;
    return true;
  });
  const pages = usePages(shown, `${cfg.table}|${chip}|${q}`, cfg.tight ? undefined : Infinity);
  const add = !open && <button className={`btn pink${cfg.tight ? ' small' : ''}`} onClick={() => setOpen(true)}>{cfg.newLabel}</button>;
  const count = (v: string) => (rows ?? []).filter((r) => groupOf(r) === v).length;

  return (
    <>
      {cfg.tight ? <div className="crud-top"><h1 className="h1">{cfg.title}</h1>{add}</div> : <><h1 className="h1">{cfg.title}</h1><p className="lead">{cfg.lead}</p></>}
      {!(cfg.tight && open) && top}
      {!cfg.tight && add}

      {open && (
        <form className="card form" onSubmit={save}>
          <h2>{editing ? 'Editar' : cfg.newLabel}</h2>
          {cfg.fields.map((f) => (
            <label key={f.key}>
              {f.label}
              {f.type === 'textarea' ? (
                <textarea rows={3} value={values[f.key] ?? ''} onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} />
              ) : f.type === 'select' || f.type === 'brand' ? (
                <select
                  required={f.required}
                  value={values[f.key] ?? ''}
                  onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                >
                  {f.type === 'brand' ? (
                    <>
                      <option value="">Sin marca</option>
                      {[...brands].map(([id, n]) => (
                        <option key={id} value={id}>
                          {n}
                        </option>
                      ))}
                    </>
                  ) : (
                    f.options?.map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))
                  )}
                </select>
              ) : (
                <input
                  required={f.required}
                  type={f.type === 'datetime' ? 'datetime-local' : f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'}
                  step={f.type === 'number' ? '0.01' : undefined}
                  value={values[f.key] ?? ''}
                  onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                />
              )}
            </label>
          ))}
          <div className="actions">
            <button className="btn pink">Guardar</button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setOpen(false);
                setEditing(null);
                setValues(blank());
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {error && <p className="error" role="alert">{error}</p>}
      {rows === null && !error && <p className="lead">Cargando…</p>}
      {rows?.length === 0 && !cfg.tight && <div className="empty">{cfg.empty}</div>}

      {rows && rows.length > 0 && (cfg.filter || cfg.search) && (
        <div className="crud-tools">
          {cfg.filter && (
            <div className="chips" role="tablist" aria-label="Filtrar">
              {([...(cfg.filter.of ? [] : [['all', 'Todo']]), ...cfg.filter.options] as (readonly [string, string])[]).map(([v, l]) => (
                <button key={v} type="button" role="tab" aria-selected={chip === v} className={`chip-btn${chip === v ? ' on' : ''}`} onClick={() => setChip(v)}>
                  {l} <small>{v === 'all' ? rows.length : count(v)}</small>
                </button>
              ))}
            </div>
          )}
          {cfg.search && <input className="crud-search" placeholder="Buscar…" aria-label="Buscar" value={q} onChange={(e) => setQ(e.target.value)} />}
        </div>
      )}
      {rows && rows.length > 0 && shown.length === 0 && <div className="empty">Nada coincide con ese filtro.</div>}
      <FindAll q={q} />

      <div className="list">
        {pages.shown.map((r) => (
          <div key={r.id} className="card brand-row">
            <div>
              {cfg.doneKey && (
                <input
                  type="checkbox"
                  aria-label={cfg.doneLabel ?? 'Hecho'}
                  checked={Boolean(r[cfg.doneKey])}
                  onChange={(e) => void patch(r.id, { [cfg.doneKey as string]: e.target.checked })}
                />
              )}{' '}
              <b>{str(r[cfg.titleKey ?? 'title'])}</b>
              {cfg.show.map((k) => {
                const f = byKey.get(k);
                const t = f ? display(f, r[k], brands) : str(r[k]);
                return t ? (
                  <div key={k} className="muted">
                    {f?.label}: {t}
                  </div>
                ) : null;
              })}
              {cfg.fold && str(r[cfg.fold]) && (
                <details className="crud-fold">
                  <summary>Leer</summary>
                  <p>{str(r[cfg.fold])}</p>
                </details>
              )}
            </div>
            <div className="actions">
              {cfg.linkKey && /^https:\/\//.test(str(r[cfg.linkKey])) && <a className="btn dark small" href={str(r[cfg.linkKey])} target="_blank" rel="noreferrer">Abrir</a>}
              {(cfg.linkKey || cfg.fold) && <button type="button" className="btn ghost small" onClick={() => void copy(str(r[cfg.linkKey ?? '']) || str(r[cfg.fold ?? '']))}>Copiar</button>}
              {cfg.statusKey && cfg.statusOptions && (
                <select
                  aria-label="Estado"
                  value={str(r[cfg.statusKey])}
                  onChange={(e) => void patch(r.id, { [cfg.statusKey as string]: e.target.value })}
                >
                  {cfg.statusOptions.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              )}
              {cfg.links?.(r).map((l) => (
                <Link key={l.label} className="btn dark small" to={l.to}>{l.label}</Link>
              ))}
              <button className="btn ghost small" onClick={() => edit(r)}>
                Editar
              </button>
              <button className="btn ghost small" onClick={() => void remove(r)}>
                Borrar
              </button>
            </div>
          </div>
        ))}
      </div>
      <Pager {...pages} />
    </>
  );
}
