import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { lookWith, textWith, type Look, type Mail, type Mails, type Text } from '../../../../supabase/functions/_shared/promail';
import { logoUrl } from '../lib/docs';
import { solidLogo, uploadLogo } from '../lib/logo';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { toPng } from './InvoiceBrand';
import '../pages/docs.css';
import '../pages/emailstudio.css';
import '../pages/plannergente.css';

export type MailStep = { /** Con qué nombre se guarda lo que escribe. */ key: string; /** El número que lleva el interruptor: el mismo en los dos idiomas. */ n: string; when: string; goal: string; def: Text; /** Es la entrega de una compra: no se apaga. */ always?: boolean; /** Por qué todavía no sale. */ wait?: string; sent?: number };
type Plan = { on: boolean; address: string; look: Look; mails: Mails };
type Props = {
  table: 'planner_marketing' | 'center_shop' | 'card_shop'; flag: 'is_on' | 'follow';
  base: Look; steps: MailStep[]; render: (key: string, mails: Mails, look: Look, address: string) => Mail;
  /** Manda el correo a su propia dirección y dice a cuál. */
  test: (key: string) => Promise<string>;
  /** Cómo se explica el plan, encendido y apagado, y lo que se pregunta al encenderlo. */
  about: { on: string; off: string; ask: string }; hint: string;
  onChange?: (on: boolean) => void;
};
const FIELDS: [keyof Text, string, number][] = [['subject', 'Asunto', 0], ['title', 'Título', 0], ['message', 'Mensaje (línea en blanco = nuevo párrafo)', 9], ['button', 'Botón', 0], ['signature', 'Firma', 2]];
/** Las imágenes que empiezan con «/» son del sitio; las demás, las que ella subió. */
export const mailFile = (p: string) => (p.startsWith('/') ? `${window.location.origin}${p}` : logoUrl(p));

/** Los correos de un producto: logo, foto, colores, textos, vista previa, prueba e interruptor. La vista previa usa el mismo código que el correo real. */
export function MailPlan({ table, flag, base, steps, render, test: sendTest, about, hint, onChange }: Props) {
  const toast = useToast();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [failed, setFailed] = useState(false);
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState('');
  const [other, setOther] = useState<Look | null>(null);
  const [saved, setSaved] = useState<'idle' | 'saving' | 'ok' | 'err'>('idle');
  const latest = useRef<Plan | null>(null);
  const dirty = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    void supabase.from(table).select(`${flag},address,look,mails`).maybeSingle().then(({ data, error }) => {
      if (error || !data) return setFailed(true);
      const d = data as unknown as Record<string, unknown>;
      latest.current = { on: d[flag] === true, address: String(d.address ?? ''), look: (d.look ?? {}) as Look, mails: (d.mails ?? {}) as Mails };
      setPlan(latest.current);
    });
    if (table !== 'planner_marketing') void supabase.from('planner_marketing').select('look').maybeSingle().then(({ data }) => setOther((data as { look?: Look } | null)?.look ?? null));
  }, [table, flag]);

  async function save(): Promise<boolean> {
    window.clearTimeout(timer.current);
    if (!dirty.current || !latest.current) return true;
    dirty.current = false;
    setSaved('saving');
    const { data: u } = await supabase.auth.getUser();
    const { address, look, mails } = latest.current;
    const { error } = u.user ? await supabase.from(table).update({ address, look, mails, updated_at: new Date().toISOString() }).eq('owner_id', u.user.id) : { error: { message: 'Sesión vencida' } };
    if (error) dirty.current = true;
    setSaved(error ? 'err' : 'ok');
    return !error;
  }
  // Al salir de la pantalla se guarda lo último que escribió.
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => () => void saveRef.current(), []);
  function change(p: Partial<Plan>) {
    if (!latest.current) return;
    latest.current = { ...latest.current, ...p };
    dirty.current = true;
    setPlan(latest.current);
    setSaved('saving');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void saveRef.current(), 800);
  }
  const editLook = (p: Look) => change({ look: { ...latest.current?.look, ...p } });
  const editMail = (k: string, p: Mails[string]) => change({ mails: { ...latest.current?.mails, [k]: { ...latest.current?.mails[k], ...p } } });

  const step = steps[i] ?? steps[0];
  const mail = useMemo(() => plan && render(step.key, plan.mails, plan.look, plan.address.trim() || 'Tu dirección postal'), [plan, step.key, render]);

  async function turn() {
    if (!plan) return;
    const on = !plan.on;
    if (on && plan.address.trim().length < 10) {
      toast('Escribe primero tu dirección postal.', 'error');
      return document.getElementById('pc-dir')?.focus();
    }
    if (on && !window.confirm(about.ask)) return;
    setBusy('turn');
    const ok = await save();
    const { data: u } = await supabase.auth.getUser();
    const { error } = ok && u.user ? await supabase.from(table).update({ [flag]: on }).eq('owner_id', u.user.id) : { error: { message: 'x' } };
    if (error) toast('No se pudo cambiar. Intenta otra vez.', 'error');
    else {
      latest.current = { ...latest.current!, on };
      setPlan(latest.current);
      onChange?.(on);
      toast(on ? 'Encendido. Los correos salen solos.' : 'Apagado. No sale ningún correo de seguimiento.');
    }
    setBusy('');
  }

  async function upload(e: ChangeEvent<HTMLInputElement>, kind: 'logo' | 'photo') {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(kind);
    try {
      const bad = () => { throw new Error('No pude leer esa imagen. Prueba con un PNG o JPG.'); };
      if (kind === 'logo') editLook({ logo: await uploadLogo(await solidLogo(f).then((b) => b ?? toPng(f)).catch(bad)) });
      else {
        const jpg = await toPng(f, 1200, 'image/jpeg').catch(bad);
        const { data: u } = await supabase.auth.getUser();
        if (!u.user) throw new Error('Sesión vencida');
        const path = `${u.user.id}/brand/${table.split('_')[0]}-${Date.now()}.jpg`;
        const { error } = await supabase.storage.from('portfolio').upload(path, jpg, { contentType: 'image/jpeg' });
        if (error) throw new Error('No se pudo subir. Intenta otra vez.');
        editLook({ photo: path });
      }
      if (!(await save())) throw new Error('Se subió, pero no se pudo guardar. Intenta otra vez.');
      toast(kind === 'logo' ? 'Logo guardado' : 'Foto guardada');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
    setBusy('');
  }

  async function test() {
    setBusy('test');
    try {
      if (!(await save())) throw new Error();
      toast(`Prueba enviada a ${await sendTest(step.key)}`);
    } catch {
      toast('No se pudo enviar la prueba. Intenta otra vez.', 'error');
    }
    setBusy('');
  }

  if (failed) return <p className="error" role="alert">No pude cargar los correos. Toca Actualizar.</p>;
  if (!plan || !mail) return <div className="skeleton" />;
  const look = lookWith(plan.look, base);
  const text = textWith(step.def, plan.mails[step.key]);
  const borrow = other && ((other.logo && other.logo !== plan.look.logo) || (other.photo && other.photo !== plan.look.photo)) ? other : null;
  const pick = (kind: 'logo' | 'photo', title: string, empty: string) => (
    <div className="inv-brand">
      <h3>{title}</h3>
      {look[kind] ? <div className="inv-logo"><img src={mailFile(look[kind])} alt={title} style={{ maxHeight: kind === 'logo' ? 90 : 220 }} /></div> : <p className="muted">{empty}</p>}
      <div className="doc-actions">
        <label className="btn dark small">{busy === kind ? 'Subiendo…' : `${look[kind] ? 'Cambiar' : 'Subir'} mi ${kind === 'logo' ? 'logo' : 'foto'}`}<input type="file" accept="image/*" disabled={Boolean(busy)} onChange={(e) => void upload(e, kind)} /></label>
        {plan.look[kind] && <button type="button" className="btn ghost small" onClick={() => editLook({ [kind]: '' })}>Quitar</button>}
      </div>
    </div>
  );
  const many = steps.length === 4 ? 'los cuatro correos' : 'todos los correos';
  return (
    <div className="docs">
      <section className="card">
        <h2>{plan.on ? 'El plan está encendido' : 'El plan está apagado'}</h2>
        <p>{plan.on ? about.on : about.off}</p>
        <label htmlFor="pc-dir">Tu dirección postal</label>
        <input id="pc-dir" value={plan.address} maxLength={200} placeholder="Calle o P.O. Box, ciudad, estado y código" disabled={plan.on} onChange={(e) => change({ address: e.target.value })} />
        <p className="muted">{plan.on ? 'Para cambiarla, apaga el plan primero.' : 'La ley de Estados Unidos la pide en los correos de promoción, y la ve quien los recibe. Si no quieres poner la de tu casa, sirve un P.O. Box.'}</p>
        <div className="actions"><button type="button" className={`btn ${plan.on ? 'ghost' : 'pink'}`} disabled={Boolean(busy)} onClick={() => void turn()}>{plan.on ? 'Apagar el plan' : 'Encender el plan'}</button></div>
      </section>

      <ol className="card pc-steps" aria-label="Los correos">
        {steps.map((s, k) => {
          const off = !s.always && Boolean(plan.mails[s.n]?.off);
          return (
            <li key={s.key} className={k === i ? 'on' : ''}>
              <button type="button" aria-expanded={k === i} onClick={() => setI(k)}><small>{k + 1} · {s.when}{off ? ' · no se manda' : s.sent ? ` · enviado a ${s.sent}` : ''}</small><b>{textWith(s.def, plan.mails[s.key]).subject}</b></button>
              {k === i && (
                <div>
                  <span>{s.goal}. {off ? '' : s.wait}</span>
                  {!s.always && <button type="button" className="btn ghost small" onClick={() => editMail(s.n, { off: !off })}>{off ? 'Volver a mandarlo' : 'No mandar este'}</button>}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="pc-head"><h2>Correo {i + 1}</h2><span className={`es-save ${saved}`} role="status" aria-live="polite">{saved === 'saving' ? 'Guardando…' : saved === 'ok' ? 'Guardado' : saved === 'err' ? 'No se pudo guardar' : ''}</span></div>
      <div className="es-grid">
        <div className="es-form">
          <details open className="card">
            <summary>Tu logo y tu foto</summary>
            {borrow && <button type="button" className="btn ghost small" disabled={Boolean(busy)} onClick={() => { editLook({ ...(borrow.logo ? { logo: borrow.logo } : {}), ...(borrow.photo ? { photo: borrow.photo } : {}) }); void save().then((ok) => toast(ok ? 'Listo, quedaron los del planner.' : 'No se pudo guardar.', ok ? 'ok' : 'error')); }}>Usar los mismos del planner gratis</button>}
            {pick('logo', 'Tu logo', `Sale arriba en ${many}.`)}
            {pick('photo', 'Tu foto', 'Sale debajo del logo, a todo lo ancho. Una horizontal se ve mejor.')}
            <label>Color del botón<input type="color" value={look.accent} onChange={(e) => editLook({ accent: e.target.value })} /></label>
            <label>Color de fondo<input type="color" value={look.bg} onChange={(e) => editLook({ bg: e.target.value })} /></label>
          </details>
          <details className="card">
            <summary>Cambiar el texto del correo {i + 1}</summary>
            {FIELDS.map(([f, l, rows]) => {
              const p = { value: plan.mails[step.key]?.[f] ?? text[f], onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => editMail(step.key, { [f]: e.target.value }) };
              return <label key={f}>{l}{rows ? <textarea rows={rows} {...p} /> : <input {...p} />}</label>;
            })}
            <p className="muted">{hint}</p>
            <button type="button" className="btn ghost small" onClick={() => { if (window.confirm('¿Volver al texto original de este correo?')) change({ mails: { ...plan.mails, [step.key]: { off: plan.mails[step.key]?.off } } }); }}>Texto original</button>
          </details>
        </div>
        <div className="es-side">
          <div className="es-meta"><span className="muted">Asunto:</span> <b>{mail.subject}</b></div>
          <iframe className="es-frame phone" title="Vista previa del correo" sandbox="" srcDoc={mail.html} />
          <div className="actions es-actions"><button type="button" className="btn pink" disabled={Boolean(busy)} onClick={() => void test()}>{busy === 'test' ? 'Enviando…' : 'Enviarme una prueba'}</button></div>
        </div>
      </div>
    </div>
  );
}
