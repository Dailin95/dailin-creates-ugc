import { SALE } from '../lib/edicion';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { track } from '../lib/visitas';

const TX = {
  es: {
    name: 'Tu nombre', email: 'Correo', brand: 'Marca',
    msg: 'Cuéntame la idea', ph: 'Producto, objetivo, plataformas, cantidad de piezas…', pack: 'Te interesa', drop: 'Quitar paquete', send: 'Enviar solicitud', sending: 'Enviando…',
    fail: 'No se pudo enviar. Intenta otra vez.', ok: '¡Recibido!', use: 'Uso tus datos para responderte.', priv: 'Aviso de privacidad', okP: 'Gracias por escribirme. Te respondo a tu correo muy pronto.'
  },
  en: {
    name: 'Your name', email: 'Email', brand: 'Brand',
    msg: 'Tell me about the idea', ph: 'Product, goal, platforms, number of pieces…', pack: 'You’re interested in', drop: 'Remove package', send: 'Send request', sending: 'Sending…',
    fail: "Couldn't send. Please try again.", ok: 'Received!', use: 'I use your details to reply.', priv: 'Privacy notice', okP: "Thanks for reaching out. I'll reply to your email very soon."
  }
} as const;

/** Formulario público de colaboraciones. Entra por la Edge Function "inquiry" (valida, limita y avisa con push).
 *  `pack` = paquete elegido con «Pedir cotización»: llega en `kind`, que da nombre a la oportunidad. */
export function InquiryForm({ lang = 'es', pack = '', onDrop }: { lang?: 'es' | 'en'; pack?: string; onDrop?: () => void }) {
  const t = TX[lang];
  const opened = useRef(Date.now());
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState('');
  // Pedir otro paquete después de enviar vuelve a abrir el formulario.
  useEffect(() => {
    if (pack) setState((s) => (s === 'done' ? 'idle' : s));
  }, [pack]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setError('');
    setState('sending');
    const p = { ...f, ...(pack ? { kind: `Cotización: ${pack}` } : {}), ms: Date.now() - opened.current, lang };
    if (SALE) {
      const r = await supabase.rpc('send_inquiry', { p });
      if (r.error) { setError(r.error.code === 'P0001' ? r.error.message : t.fail); return setState('idle'); }
      track('solicitud');
      onDrop?.();
      return setState('done');
    }
    const { data, error: err } = await supabase.functions.invoke('inquiry', { body: { action: 'submit', ...p } });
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
    track('solicitud');
    onDrop?.();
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
      {pack && (
        <p className="pfx-form-pack" role="status">
          <span>{t.pack}: <b>{pack}</b></span>
          <button type="button" aria-label={t.drop} onClick={onDrop}>✕</button>
        </p>
      )}
      <div className="two">
        <label>{t.name}<input name="name" required maxLength={120} autoComplete="name" /></label>
        <label>{t.brand}<input name="brand" maxLength={160} autoComplete="organization" /></label>
      </div>
      <label>{t.email}<input name="email" type="email" required maxLength={200} autoComplete="email" inputMode="email" /></label>
      <label>{t.msg}<textarea name="message" required minLength={10} maxLength={4000} rows={3} placeholder={t.ph} /></label>
      <input name="website2" tabIndex={-1} autoComplete="off" aria-hidden="true" className="pfx-hp" />
      {error && <p className="pfx-form-err" role="alert">{error}</p>}
      <button className="pfx-pill light" data-mag="" type="submit" disabled={state === 'sending'}><span data-mag-in="">{state === 'sending' ? t.sending : t.send}</span></button>
      <p className="pfx-form-priv">{t.use} <Link to="/legal/privacidad">{t.priv}</Link></p>
    </form>
  );
}
