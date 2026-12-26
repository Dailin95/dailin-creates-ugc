import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MAIL_TEXT, mailLook, payMail, sampleDoc, VARS, type MailKind, type MailLook, type MailText, type PayMails } from '../../../../supabase/functions/pay/mail';
import { quoteTerms } from '../../../../supabase/functions/pay/contracts';
import { InvoiceBrand, toPng } from '../components/InvoiceBrand';
import { solidLogo, uploadLogo } from '../lib/logo';
import { EMPTY_BUSINESS, loadBusiness, logoUrl, saveBusiness, today, type Business, type Lang } from '../lib/docs';
import { pay } from '../lib/pay';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import './docs.css';
import './emailstudio.css';

const KINDS: [MailKind, string][] = [['quote', 'Cotización'], ['contract', 'Contrato'], ['signed', 'Contrato firmado'], ['invoice', 'Factura'], ['paid', 'Gracias por el pago']];
const LEAD: Record<MailKind, string> = {
  quote: 'Lo que recibe la marca cuando le envías una cotización.',
  contract: 'El primer correo: lleva el link para leer y firmar tu contrato.',
  signed: 'Sale solo cuando tu cliente firma, con su copia.',
  invoice: 'Lo que recibe tu cliente cuando le envías una factura.',
  paid: 'Sale solo cuando te pagan con Stripe.'
};
const VAR_ES: Record<(typeof VARS)[number], string> = { nombre: 'Nombre', numero: 'Número', total: 'Total', servicio: 'Servicio', vence: 'Fecha límite' };

/** Editor de los correos a clientes. La vista previa usa el mismo código que el correo real. */
export function CorreosCobro() {
  const toast = useToast();
  const [params] = useSearchParams();
  const [kind, setKind] = useState<MailKind>(() => KINDS.find(([k]) => k === params.get('c'))?.[0] ?? 'invoice');
  const [lang, setLang] = useState<Lang>('es');
  const [mails, setMails] = useState<PayMails | null>(null);
  const [biz, setBiz] = useState<Business>(EMPTY_BUSINESS);
  const [saved, setSaved] = useState<'idle' | 'saving' | 'ok' | 'err'>('idle');
  const [busy, setBusy] = useState('');
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef<PayMails | null>(null);
  const dirty = useRef(false);
  const field = useRef<keyof MailText>('message');

  useEffect(() => {
    void (async () => {
      const [{ data, error }, b] = await Promise.all([supabase.from('settings').select('pay_mails').maybeSingle(), loadBusiness()]);
      if (error) return toast(error.message, 'error');
      const m = ((data as { pay_mails?: PayMails } | null)?.pay_mails) ?? {};
      latest.current = m;
      setMails(m);
      setBiz(b);
    })();
  }, [toast]);

  async function save(): Promise<boolean> {
    window.clearTimeout(timer.current);
    if (!dirty.current || !latest.current) return true;
    dirty.current = false;
    setSaved('saving');
    const { data: u } = await supabase.auth.getUser();
    const { error } = u.user ? await supabase.from('settings').upsert({ owner_id: u.user.id, pay_mails: latest.current }, { onConflict: 'owner_id' }) : { error: { message: 'Sesión vencida' } };
    if (error) dirty.current = true;
    setSaved(error ? 'err' : 'ok');
    return !error;
  }
  // Al salir de la pantalla se guarda lo último que escribió.
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => () => void saveRef.current(), []);

  function change(next: PayMails) {
    latest.current = next;
    dirty.current = true;
    setMails(next);
    setSaved('saving');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void saveRef.current(), 800);
  }
  const own = mails?.[kind]?.[lang] ?? {};
  // El campo muestra lo escrito tal cual, aunque esté vacío.
  const value = (k: keyof MailText) => own[k] ?? MAIL_TEXT[kind][lang][k];
  const edit = (k: keyof MailText, v: string) => change({ ...mails, [kind]: { ...mails?.[kind], [lang]: { ...own, [k]: v } } });
  const look = mailLook(mails);
  const editLook = (p: Partial<MailLook>) => change({ ...latest.current, look: { ...latest.current?.look, ...p } });

  const mail = useMemo(() => {
    const d = sampleDoc(lang, today(), kind);
    return payMail(kind, d, biz, mails, { url: 'https://creates.thelaunchera.com', terms: quoteTerms(d.data, lang), file: logoUrl });
  }, [kind, lang, mails, biz]);

  async function photo(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy('photo');
    try {
      // Subió su logo donde va la foto: se pone en su lugar, arriba del correo.
      const logo = await solidLogo(f).catch(() => null);
      if (logo) {
        const path = await uploadLogo(logo);
        const err = await saveBusiness({ ...(await loadBusiness()), logo: path });
        if (err) throw new Error(err);
        setBiz((b) => ({ ...b, logo: path }));
        toast('Esa imagen es un logo de fondo transparente: la puse arriba, como tu logo.');
        setBusy('');
        return;
      }
      const jpg = await toPng(f, 1200, 'image/jpeg').catch(() => { throw new Error('No pude leer esa imagen. Prueba con un PNG o JPG.'); });
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error('Sesión vencida');
      const path = `${u.user.id}/brand/correo-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from('portfolio').upload(path, jpg, { contentType: 'image/jpeg' });
      if (error) throw new Error(error.message);
      editLook({ photo: path });
    } catch (err) {
      toast((err as Error).message, 'error');
    }
    setBusy('');
  }

  async function test() {
    setBusy('test');
    try {
      if (!(await save())) throw new Error('No se pudo guardar. Intenta otra vez.');
      toast(`Prueba enviada a ${(await pay('sample', undefined, { kind, lang })).to}`);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setBusy('');
  }

  function reset() {
    if (!window.confirm('¿Volver al texto original de este correo? Se borra lo que escribiste en este idioma.')) return;
    change({ ...mails, [kind]: { ...mails?.[kind], [lang]: {} } });
  }

  if (!mails) return <div className="skeleton" />;
  const inp = (k: keyof MailText) => ({ value: value(k), onFocus: () => { field.current = k; }, onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => edit(k, e.target.value) });

  return (
    <div className="docs">
      <p><Link to="/centro/cobros" className="muted">← Cobros</Link></p>
      <h1 className="h1">Correos a clientes</h1>
      <p className="lead">{LEAD[kind]}</p>
      <div className="es-filter">
        {KINDS.map(([k, l]) => <button key={k} className={kind === k ? 'on' : ''} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}
      </div>
      <div className="es-filter">
        {(['es', 'en'] as const).map((l) => <button key={l} className={lang === l ? 'on' : ''} aria-pressed={lang === l} onClick={() => setLang(l)}>{l === 'es' ? 'Español' : 'English'}</button>)}
        <span className={`es-save ${saved}`} role="status" aria-live="polite" style={{ alignSelf: 'center' }}>{saved === 'saving' ? 'Guardando…' : saved === 'ok' ? 'Guardado' : saved === 'err' ? 'No se pudo guardar' : ''}</span>
      </div>

      <div className="es-grid">
        <div className="es-form">
          <details open className="card">
            <summary>Texto</summary>
            <label>Asunto<input {...inp('subject')} /></label>
            <label>Saludo<input {...inp('hello')} /></label>
            <label>Mensaje (línea en blanco = nuevo párrafo)<textarea rows={5} {...inp('message')} /></label>
            {kind !== 'paid' && kind !== 'quote' && <label>Botón<input {...inp('button')} /></label>}
            <label>Despedida<textarea rows={2} {...inp('closing')} /></label>
            <label>Firma<textarea rows={2} {...inp('signature')} /></label>
            <p className="muted" style={{ marginBottom: 0 }}>Toca un dato para agregarlo donde estás escribiendo. Se llena solo en cada correo.</p>
            <div className="es-vars">
              {VARS.map((v) => <button key={v} type="button" onClick={() => edit(field.current, `${value(field.current).trimEnd()} {${v}}`)}>+ {VAR_ES[v]}</button>)}
            </div>
          </details>
          <details open className="card">
            <summary>Estilo (todos estos correos)</summary>
            <InvoiceBrand biz={biz} payment={false} onChange={(p) => setBiz((b) => ({ ...b, ...p }))} />
            <label>Color del botón<input type="color" value={look.accent} onChange={(e) => editLook({ accent: e.target.value })} /></label>
            <label>Color de fondo<input type="color" value={look.bg} onChange={(e) => editLook({ bg: e.target.value })} /></label>
            <div className="inv-brand" style={{ marginTop: 12 }}>
              <h3>Foto (opcional)</h3>
              {look.photo && <div className="inv-logo"><img src={logoUrl(look.photo)} alt="Foto del correo" /></div>}
              <div className="doc-actions">
                <label className="btn dark small">{busy === 'photo' ? 'Subiendo…' : look.photo ? 'Cambiar foto' : 'Subir foto'}<input type="file" accept="image/*" disabled={Boolean(busy)} onChange={(e) => void photo(e)} /></label>
                {look.photo && <button type="button" className="btn ghost small" onClick={() => editLook({ photo: '' })}>Quitar</button>}
              </div>
            </div>
          </details>
        </div>
        <div className="es-side">
          <div className="es-meta"><span className="muted">Asunto:</span> <b>{mail.subject}</b></div>
          <iframe className="es-frame phone" title="Vista previa del correo" sandbox="" srcDoc={mail.html} />
          <p className="muted">Vista previa con datos de ejemplo.</p>
        </div>
      </div>
      <div className="actions es-actions">
        <button className="btn pink" disabled={Boolean(busy)} onClick={() => void test()}>{busy === 'test' ? 'Enviando…' : 'Enviarme una prueba'}</button>
        <button className="btn ghost" onClick={reset}>Texto original</button>
      </div>
    </div>
  );
}
