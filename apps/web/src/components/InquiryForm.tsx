import { useRef, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';

const KINDS = ['Video UGC', 'Fotos de producto', 'Paquete video + fotos', 'Contenido para anuncios', 'Otro'];
const BUDGETS = ['Menos de $300', '$300 – $700', '$700 – $1,500', 'Más de $1,500', 'Aún no lo sé'];
const TIMES = ['Lo antes posible', 'En 2 a 4 semanas', 'En 1 a 2 meses', 'Flexible'];

/** Formulario público de colaboraciones. Entra por la Edge Function "inquiry" (valida, limita y avisa con push). */
export function InquiryForm() {
  const opened = useRef(Date.now());
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState('');

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setError('');
    setState('sending');
    const { data, error: err } = await supabase.functions.invoke('inquiry', {
      body: { action: 'submit', ...f, ms: Date.now() - opened.current, lang: navigator.language.slice(0, 2) }
    });
    if (err || !data?.ok) {
      let m = 'No se pudo enviar. Intenta otra vez.';
      try {
        const ctx = (err as { context?: Response } | null)?.context;
        if (ctx) m = ((await ctx.json()) as { error?: string }).error ?? m;
      } catch { /* sin detalle */ }
      setError(m);
      setState('idle');
      return;
    }
    setState('done');
  }

  if (state === 'done')
    return (
      <div className="pfx-form-done" role="status">
        <b>¡Recibido!</b>
        <p>Gracias por escribirme. Te respondo a tu correo muy pronto.</p>
      </div>
    );

  return (
    <form className="pfx-form" onSubmit={(e) => void submit(e)}>
      <div className="two">
        <label>Tu nombre<input name="name" required maxLength={120} autoComplete="name" /></label>
        <label>Correo<input name="email" type="email" required maxLength={200} autoComplete="email" inputMode="email" /></label>
      </div>
      <div className="two">
        <label>Marca<input name="brand" maxLength={160} autoComplete="organization" /></label>
        <label>Web o Instagram<input name="website" maxLength={300} inputMode="url" /></label>
      </div>
      <div className="three">
        <label>¿Qué necesitas?<select name="kind" defaultValue=""><option value="" disabled>Elige</option>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
        <label>Presupuesto<select name="budget" defaultValue=""><option value="" disabled>Elige</option>{BUDGETS.map((k) => <option key={k}>{k}</option>)}</select></label>
        <label>¿Para cuándo?<select name="timeline" defaultValue=""><option value="" disabled>Elige</option>{TIMES.map((k) => <option key={k}>{k}</option>)}</select></label>
      </div>
      <label>Cuéntame la idea<textarea name="message" required minLength={10} maxLength={4000} rows={4} placeholder="Producto, objetivo, plataformas, cantidad de piezas…" /></label>
      <input name="website2" tabIndex={-1} autoComplete="off" aria-hidden="true" className="pfx-hp" />
      {error && <p className="pfx-form-err" role="alert">{error}</p>}
      <button className="pfx-pill light" type="submit" disabled={state === 'sending'}>{state === 'sending' ? 'Enviando…' : 'Enviar solicitud'}</button>
    </form>
  );
}
