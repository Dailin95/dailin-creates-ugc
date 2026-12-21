import { useEffect, useRef, useState } from 'react';
import { money } from '../lib/docs';
import { loadServices, type Service } from '../lib/services';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import '../pages/docs.css';

type Props = { services: Service[]; onChange: (s: Service[]) => void; onPick?: (s: Service) => void; startEditing?: boolean };

/** Mis servicios: nombre y, al lado, lo que cobro. Tocar uno lo suma a la factura; «Editar» cambia nombres y precios. */
export function ServiceList({ services, onChange, onPick, startEditing = false }: Props) {
  const toast = useToast();
  const [edit, setEdit] = useState(startEditing);
  const [busy, setBusy] = useState(false);
  const pending = useRef(new Map<string, Partial<Service>>());
  const timer = useRef<number | undefined>(undefined);

  /** Guarda lo pendiente. En iPhone tocar un botón no siempre saca el foco del campo, por eso no depende de onBlur. */
  async function flush() {
    window.clearTimeout(timer.current);
    const todo = [...pending.current];
    pending.current.clear();
    for (const [id, p] of todo) {
      const { error } = await supabase.from('rate_cards').update({ ...p, ...(p.name === undefined ? {} : { name: p.name.trim() || 'Servicio nuevo' }), updated_at: new Date().toISOString() }).eq('id', id);
      if (error) {
        pending.current.set(id, { ...p, ...pending.current.get(id) });
        toast(`No se guardó: ${error.message}`, 'error');
      }
    }
  }
  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => () => void flushRef.current(), []);

  function change(id: string, p: Partial<Service>) {
    onChange(services.map((s) => (s.id === id ? { ...s, ...p } : s)));
    pending.current.set(id, { ...pending.current.get(id), ...p });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flushRef.current(), 600);
  }

  async function add() {
    setBusy(true);
    await flush();
    const order = Math.max(0, ...services.map((s) => s.inputs?.order ?? 0)) + 1;
    const { error } = await supabase.from('rate_cards').insert({ name: 'Servicio nuevo', inputs: { order } });
    if (error) toast(error.message, 'error');
    else onChange(await loadServices());
    setBusy(false);
  }

  async function remove(s: Service) {
    if (!window.confirm(`¿Quitar «${s.name}» de tus servicios? Tus facturas no cambian.`)) return;
    pending.current.delete(s.id);
    const { error } = await supabase.from('rate_cards').delete().eq('id', s.id);
    if (error) return toast(error.message, 'error');
    onChange(services.filter((x) => x.id !== s.id));
  }

  return (
    <section className="card svc">
      <header>
        <h2>Mis servicios</h2>
        <button type="button" className="btn ghost small" aria-pressed={edit} onClick={() => setEdit(!edit)}>{edit ? 'Listo' : 'Editar precios'}</button>
      </header>
      {services.length === 0 && <p className="muted">Agrega lo que haces y cuánto cobras.</p>}
      {!edit && (
        <div className="svc-list">
          {services.map((s) => {
            const inner = <><span>{s.name}</span><b>{s.base_rate === null ? <i>Sin precio</i> : money(s.base_rate, s.currency, 'es')}</b>{onPick && <em aria-hidden="true">+</em>}</>;
            return onPick
              ? <button key={s.id} type="button" onClick={() => onPick(s)} aria-label={`Agregar ${s.name} a la factura`}>{inner}</button>
              : <div key={s.id}>{inner}</div>;
          })}
        </div>
      )}
      {edit && (
        <div className="svc-edit">
          {services.map((s) => (
            <div key={s.id} className="svc-row">
              <label className="svc-name">Servicio<input value={s.name} onChange={(e) => change(s.id, { name: e.target.value })} /></label>
              <label className="svc-price">Cobro ({s.currency})<input type="number" inputMode="decimal" min={0} step="0.01" placeholder="0.00" value={s.base_rate ?? ''} onChange={(e) => change(s.id, { base_rate: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) })} /></label>
              <label className="svc-en">En inglés<input value={s.inputs?.en ?? ''} onChange={(e) => change(s.id, { inputs: { ...s.inputs, en: e.target.value } })} /></label>
              <button type="button" className="btn ghost small" aria-label={`Quitar ${s.name}`} onClick={() => void remove(s)}>✕</button>
            </div>
          ))}
          <button type="button" className="btn dark small" disabled={busy} onClick={() => void add()}>+ Servicio</button>
        </div>
      )}
    </section>
  );
}
