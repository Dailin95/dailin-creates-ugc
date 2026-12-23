import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { recorded } from '../lib/paquete';
import { supabase } from '../lib/supabase';
import { loadSteps, type Done, type Step } from '../lib/next';
import { localDay } from '../lib/record';
import { planPublish } from '../lib/publishPlan';
import { useToast } from '../lib/toast';
import { calChanged } from '../lib/notices';
import './now.css';

const TIMES = [
  { m: 10, label: '10 min' },
  { m: 20, label: '20 min' },
  { m: 60, label: '1 hora' }
];
const KEY = 'dc-now';
type Saved = { t: number; day: string; skip: string[] };

function read(): Saved {
  const base = { t: 20, day: localDay(), skip: [] as string[] };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    if (!s || !TIMES.some((x) => x.m === s.t)) return base;
    // Lo que dejaste para después vuelve al día siguiente.
    return s.day === base.day && Array.isArray(s.skip) ? s : { ...base, t: s.t };
  } catch {
    return base;
  }
}

export function NowCard({ rev = 0, onChange }: { rev?: number; onChange?: () => void }) {
  const toast = useToast();
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(read);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<Done | null>(null);

  const load = useCallback(async () => {
    try {
      setSteps((await loadSteps()).steps);
      setError('');
    } catch {
      setError('No pude ver qué te toca. Revisa tu internet y toca «Reintentar».');
    }
  }, []);
  useEffect(() => void load(), [load, rev]);

  const keep = (s: Saved) => {
    setSaved(s);
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* sin almacenamiento */
    }
  };

  const fits = (steps ?? []).filter((s) => s.minutes <= saved.t);
  const step = fits.find((s) => !saved.skip.includes(s.key));

  async function write(d: Done, undo: boolean): Promise<boolean> {
    // Solo cambia la pieza si sigue en la etapa que ves aquí.
    const q =
      d.table !== 'studio_pieces'
        ? supabase.from(d.table).update({ done: !undo }).eq('id', d.id).select('id')
        : supabase.from('studio_pieces').update({ status: undo ? d.from : d.to }).eq('id', d.id).eq('status', undo ? d.to : d.from).select('id');
    const { data, error: e } = await q;
    if (e || !data?.length) {
      toast(e ? 'No se pudo guardar.' : 'Esa pieza ya había cambiado. Actualicé la lista.', 'error');
      await load();
      return false;
    }
    return true;
  }
  async function finish(d: Done) {
    setBusy(true);
    if (await write(d, false)) {
      setLast(d);
      if (d.table !== 'plan_items') recorded();
      calChanged();
      if (d.table === 'studio_pieces' && d.to === 'ready') toast(await planPublish(d.id, d.title));
      await load();
      onChange?.();
    }
    setBusy(false);
  }
  async function undo() {
    if (!last) return;
    setBusy(true);
    if (await write(last, true)) {
      await load();
      onChange?.();
    }
    setLast(null);
    setBusy(false);
  }

  return (
    <section className="card now" aria-labelledby="now-h">
      <h2 id="now-h" className="now-h">Haz esto ahora</h2>
      <div className="now-times" role="group" aria-label="¿Cuánto tiempo tienes?">
        {TIMES.map((x) => (
          <button key={x.m} type="button" className={`chip-btn${saved.t === x.m ? ' on' : ''}`} aria-pressed={saved.t === x.m} onClick={() => keep({ ...saved, t: x.m })}>
            {x.label}
          </button>
        ))}
      </div>

      {error && (
        <>
          <div className="error">{error}</div>
          <button type="button" className="btn ghost small" onClick={() => void load()}>Reintentar</button>
        </>
      )}
      {!steps && !error && <div className="skeleton" />}

      {steps && !error && step && (
        <div className="now-step" key={step.key} aria-live="polite">
          <small>{step.verb} · unos {step.minutes} min</small>
          <p className="now-title">{step.title}</p>
          <p className="now-why">{step.why}</p>
          <Link to={step.to} className="btn pink now-go">{step.cta}</Link>
          <div className="now-more">
            {step.done && (
              <button type="button" className="btn ghost small" disabled={busy} onClick={() => void finish(step.done as Done)}>
                {step.doneLabel}
              </button>
            )}
            <button type="button" className="btn ghost small" disabled={busy} onClick={() => keep({ ...saved, day: localDay(), skip: [...saved.skip, step.key] })}>
              Otra cosa
            </button>
          </div>
        </div>
      )}

      {steps && !error && !step && (
        <div className="now-step">
          <p className="now-title">{fits.length ? 'No queda nada más para este rato.' : 'Nada pendiente que quepa en este rato.'}</p>
          {fits.length > 0 && (
            <button type="button" className="btn ghost small" onClick={() => keep({ ...saved, skip: [] })}>Ver otra vez lo que salté</button>
          )}
        </div>
      )}

      {last && (
        <p className="now-undo" role="status">
          Hecho: {last.title}
          <button type="button" disabled={busy} onClick={() => void undo()}>Deshacer</button>
        </p>
      )}
    </section>
  );
}
