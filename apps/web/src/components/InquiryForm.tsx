import { useRef, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';

const TX = {
  es: {
    kinds: ['Video UGC', 'Fotos de producto', 'Paquete video + fotos', 'Contenido para anuncios', 'Otro'],
    budgets: ['Menos de $300', '$300 – $700', '$700 – $1,500', 'Más de $1,500', 'Aún no lo sé'],
    times: ['Lo antes posible', 'En 2 a 4 semanas', 'En 1 a 2 meses', 'Flexible'],
    name: 'Tu nombre', email: 'Correo', brand: 'Marca', web: 'Web o Instagram', kind: '¿Qué necesitas?', budget: 'Presupuesto', when: '¿Para cuándo?', pick: 'Elige',
    msg: 'Cuéntame la idea', ph: 'Producto, objetivo, plataformas, cantidad de piezas…', send: 'Enviar solicitud', sending: 'Enviando…',
    fail: 'No se pudo enviar. Intenta otra vez.', ok: '¡Recibido!', okP: 'Gracias por escribirme. Te respondo a tu correo muy pronto.'
  },
  en: {
    kinds: ['UGC video', 'Product photos', 'Video + photo package', 'Ad content', 'Other'],
    budgets: ['Under $300', '$300 – $700', '$700 – $1,500', 'Over $1,500', 'Not sure yet'],
    times: ['As soon as possible', 'In 2–4 weeks', 'In 1–2 months', 'Flexible'],
    name: 'Your name', email: 'Email', brand: 'Brand', web: 'Website or Instagram', kind: 'What do you need?', budget: 'Budget', when: 'Timeline', pick: 'Choose',
    msg: 'Tell me about the idea', ph: 'Product, goal, platforms, number of pieces…', send: 'Send request', sending: 'Sending…',
    fail: "Couldn't send. Please try again.", ok: 'Received!', okP: "Thanks for reaching out. I'll reply to your email very soon."
  }
} as const;

/** Formulario público de colaboraciones. Entra por la Edge Function "inquiry" (valida, limita y avisa con push). */
export function InquiryForm({ lang = 'es' }: { lang?: 'es' | 'en' }) {
  const t = TX[lang];
  const opened = useRef(Date.now());
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState('');

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setError('');
    setState('sending');
    const { data, error: err } = await supabase.functions.invoke('inquiry', {
      body: { action: 'submit', ...f, ms: Date.now() - opened.current, lang }
    });
    if (err || !data?.ok) {
      let m: string = t.fail;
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
        <b>{t.ok}</b>
        <p>{t.okP}</p>
      </div>
    );

  return (
    <form className="pfx-form" onSubmit={(e) => void submit(e)}>
      <div className="two">
        <label>{t.name}<input name="name" required maxLength={120} autoComplete="name" /></label>
        <label>{t.email}<input name="email" type="email" required maxLength={200} autoComplete="email" inputMode="email" /></label>
      </div>
      <div className="two">
        <label>{t.brand}<input name="brand" maxLength={160} autoComplete="organization" /></label>
        <label>{t.web}<input name="website" maxLength={300} inputMode="url" /></label>
      </div>
      <div className="three">
        <label>{t.kind}<select name="kind" defaultValue=""><option value="" disabled>{t.pick}</option>{t.kinds.map((k) => <option key={k}>{k}</option>)}</select></label>
        <label>{t.budget}<select name="budget" defaultValue=""><option value="" disabled>{t.pick}</option>{t.budgets.map((k) => <option key={k}>{k}</option>)}</select></label>
        <label>{t.when}<select name="timeline" defaultValue=""><option value="" disabled>{t.pick}</option>{t.times.map((k) => <option key={k}>{k}</option>)}</select></label>
      </div>
      <label>{t.msg}<textarea name="message" required minLength={10} maxLength={4000} rows={4} placeholder={t.ph} /></label>
      <input name="website2" tabIndex={-1} autoComplete="off" aria-hidden="true" className="pfx-hp" />
      {error && <p className="pfx-form-err" role="alert">{error}</p>}
      <button className="pfx-pill light" type="submit" disabled={state === 'sending'}>{state === 'sending' ? t.sending : t.send}</button>
    </form>
  );
}
