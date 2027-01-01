import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { lookOf, PLAN, planMail, SALE_STEP, textOf, type Look, type Mails, type Text } from '../../../../supabase/functions/planner/marketing';
import { toPng } from '../components/InvoiceBrand';
import { logoUrl } from '../lib/docs';
import { solidLogo, uploadLogo } from '../lib/logo';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import type { Person } from './PlannerGente';
import './docs.css';
import './emailstudio.css';

type Plan = { is_on: boolean; address: string; look: Look; mails: Mails };
const FIELDS: [keyof Text, string, number][] = [['subject', 'Asunto', 0], ['title', 'Título', 0], ['message', 'Mensaje (línea en blanco = nuevo párrafo)', 9], ['button', 'Botón', 0], ['signature', 'Firma', 2]];

/** Plan de correos para la lista del planner. La vista previa usa el mismo código que el correo real. */
export function PlannerCorreos({ all }: { all: Person[] }) {
  const toast = useToast();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [failed, setFailed] = useState(false);
  const [sale, setSale] = useState(false);
  const [n, setN] = useState(1);
  const [busy, setBusy] = useState('');
  const [saved, setSaved] = useState<'idle' | 'saving' | 'ok' | 'err'>('idle');
  const latest = useRef<Plan | null>(null);
  const dirty = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    void Promise.all([supabase.from('planner_marketing').select('is_on,address,look,mails').maybeSingle(), supabase.from('center_shop').select('is_open').maybeSingle()]).then(([a, b]) => {
      if (a.error || !a.data) return setFailed(true);
      latest.current = a.data as Plan;
      setPlan(latest.current);
      setSale((b.data as { is_open?: boolean } | null)?.is_open === true);
    });
  }, []);

  async function save(): Promise<boolean> {
    window.clearTimeout(timer.current);
    if (!dirty.current || !latest.current) return true;
    dirty.current = false;
    setSaved('saving');
    const { data: u } = await supabase.auth.getUser();
    const { address, look, mails } = latest.current;
    const { error } = u.user ? await supabase.from('planner_marketing').update({ address, look, mails, updated_at: new Date().toISOString() }).eq('owner_id', u.user.id) : { error: { message: 'Sesión vencida' } };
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
  const editMail = (k: number, p: Mails[string]) => change({ mails: { ...latest.current?.mails, [k]: { ...latest.current?.mails[k], ...p } } });

  const mail = useMemo(() => plan && planMail(n, plan.mails, plan.look, { name: 'Nombre', bye: 'https://creates.thelaunchera.com', address: plan.address.trim() || 'Tu dirección postal', file: logoUrl }), [plan, n]);

  async function turn() {
    if (!plan) return;
    const on = !plan.is_on;
    if (on && plan.address.trim().length < 10) {
      toast('Escribe primero tu dirección postal.', 'error');
      return document.getElementById('pc-dir')?.focus();
    }
    const ready = all.filter((p) => p.verified_at && p.news).length;
    if (on && !window.confirm(`Los correos empiezan a salir solos, uno por persona y en orden, a quien los pidió (hoy: ${ready}). El primero sale mañana a las 10:20 a. m. o después. ¿Lo enciendo?`)) return;
    setBusy('turn');
    const ok = await save();
    const { data: u } = await supabase.auth.getUser();
    const { error } = ok && u.user ? await supabase.from('planner_marketing').update({ is_on: on }).eq('owner_id', u.user.id) : { error: { message: 'x' } };
    if (error) toast('No se pudo cambiar. Intenta otra vez.', 'error');
    else {
      latest.current = { ...latest.current!, is_on: on };
      setPlan(latest.current);
      toast(on ? 'Encendido. Los correos salen solos.' : 'Apagado. No sale ningún correo.');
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
        const path = `${u.user.id}/brand/planner-${Date.now()}.jpg`;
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
    const ok = await save();
    const { data, error } = ok ? await supabase.functions.invoke('planner', { body: { action: 'mail-test', n } }) : { data: null, error: true };
    if (error) toast('No se pudo enviar la prueba. Intenta otra vez.', 'error');
    else toast(`Prueba enviada a ${(data as { to: string }).to}`);
    setBusy('');
  }

  if (failed) return <p className="error" role="alert">No pude cargar el plan. Toca Actualizar.</p>;
  if (!plan || !mail) return <div className="skeleton" />;
  const look = lookOf(plan.look);
  const text = textOf(n, plan.mails);
  const pick = (kind: 'logo' | 'photo', title: string, hint: string) => (
    <div className="inv-brand">
      <h3>{title}</h3>
      {look[kind] ? <div className="inv-logo"><img src={logoUrl(look[kind])} alt={title} style={{ maxHeight: kind === 'logo' ? 90 : 220 }} /></div> : <p className="muted">{hint}</p>}
      <div className="doc-actions">
        <label className="btn dark small">{busy === kind ? 'Subiendo…' : `${look[kind] ? 'Cambiar' : 'Subir'} mi ${kind === 'logo' ? 'logo' : 'foto'}`}<input type="file" accept="image/*" disabled={Boolean(busy)} onChange={(e) => void upload(e, kind)} /></label>
        {look[kind] && <button type="button" className="btn ghost small" onClick={() => editLook({ [kind]: '' })}>Quitar</button>}
      </div>
    </div>
  );

  return (
    <div className="docs">
      <section className="card">
        <h2>{plan.is_on ? 'El plan está encendido' : 'El plan está apagado'}</h2>
        <p>{plan.is_on ? 'Cada mañana sale el correo que le toca a cada persona. Uno a la vez, y solo a quien los pidió.' : 'Cuatro correos que salen solos, en orden, a quien entró al planner y pidió tus novedades. Léelos, pon tu logo y tu foto, y enciéndelo.'}</p>
        <label htmlFor="pc-dir">Tu dirección postal</label>
        <input id="pc-dir" value={plan.address} maxLength={200} placeholder="Calle o P.O. Box, ciudad, estado y código" disabled={plan.is_on} onChange={(e) => change({ address: e.target.value })} />
        <p className="muted">{plan.is_on ? 'Para cambiarla, apaga el plan primero.' : 'La ley de Estados Unidos la pide en los correos de promoción, y la ve quien los recibe. Si no quieres poner la de tu casa, sirve un P.O. Box.'}</p>
        <div className="actions"><button type="button" className={`btn ${plan.is_on ? 'ghost' : 'pink'}`} disabled={Boolean(busy)} onClick={() => void turn()}>{plan.is_on ? 'Apagar el plan' : 'Encender el plan'}</button></div>
      </section>

      <ol className="card pc-steps" aria-label="Los cuatro correos">
        {PLAN.map((s, i) => {
          const k = i + 1, off = Boolean(plan.mails[k]?.off), sent = all.filter((p) => p.sent?.includes(k)).length;
          return (
            <li key={k} className={n === k ? 'on' : ''}>
              <button type="button" aria-expanded={n === k} onClick={() => setN(k)}><small>{k} · {s.when}{off ? ' · no se manda' : sent ? ` · enviado a ${sent}` : ''}</small><b>{textOf(k, plan.mails).subject}</b></button>
              {n === k && (
                <div>
                  <span>{s.goal}. {k === SALE_STEP && !sale && !off ? 'Espera a que abras la venta de Mi Centro.' : ''}</span>
                  <button type="button" className="btn ghost small" onClick={() => editMail(k, { off: !off })}>{off ? 'Volver a mandarlo' : 'No mandar este'}</button>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="pc-head"><h2>Correo {n}</h2><span className={`es-save ${saved}`} role="status" aria-live="polite">{saved === 'saving' ? 'Guardando…' : saved === 'ok' ? 'Guardado' : saved === 'err' ? 'No se pudo guardar' : ''}</span></div>
      <div className="es-grid">
        <div className="es-form">
          <details open className="card">
            <summary>Tu logo y tu foto</summary>
            {pick('logo', 'Tu logo', 'Sale arriba en los cuatro correos.')}
            {pick('photo', 'Tu foto', 'Sale debajo del logo, a todo lo ancho. Una horizontal se ve mejor.')}
            <label>Color del botón<input type="color" value={look.accent} onChange={(e) => editLook({ accent: e.target.value })} /></label>
            <label>Color de fondo<input type="color" value={look.bg} onChange={(e) => editLook({ bg: e.target.value })} /></label>
          </details>
          <details className="card">
            <summary>Cambiar el texto del correo {n}</summary>
            {FIELDS.map(([f, l, rows]) => {
              const p = { value: plan.mails[n]?.[f] ?? text[f], onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => editMail(n, { [f]: e.target.value }) };
              return <label key={f}>{l}{rows ? <textarea rows={rows} {...p} /> : <input {...p} />}</label>;
            })}
            <p className="muted">{'{nombre}'} se cambia solo por el nombre de cada persona. Si no lo puso, no sale nada.</p>
            <button type="button" className="btn ghost small" onClick={() => { if (window.confirm('¿Volver al texto original de este correo?')) change({ mails: { ...plan.mails, [n]: { off: plan.mails[n]?.off } } }); }}>Texto original</button>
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
