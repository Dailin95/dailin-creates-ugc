import { me } from '../lib/yo';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Paged } from '../components/Paged';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { loadServices, type Service } from '../lib/services';
import { loadBusiness } from '../lib/docs';
import { RULES, rulesOf, type Rules } from '../lib/review';
import { PdfButton } from '../components/PdfButton';
import { briefOf, checksOf, eachVideo, hasOffer, mineOf, quoteUrl, readOffer, replyOf, reviewOf, usd, wholePay, type Check, type Fix, type Mine } from '../lib/offer';
import { OPP_COLS, acceptOffer, addOffer, contactFor, draftReply, guessLang, nameOf, saveOffer, textOf, type Opp } from '../lib/offerstore';
import './ofertas.css';
import '../components/review.css';

type Camp = { id: string; title: string; status: string; fee: number | null; opportunity_id: string | null };
type Deliv = { id: string; campaign_id: string; title: string; status: string; due_on: string | null };
type Docu = { id: string; kind: string; number: string; status: string; total: number | null; opportunity_id: string | null; campaign_id: string | null };
type Mail = { id: string; brand_id: string | null; subject: string | null; status: string };
const STATUS: [string, string][] = [['found', 'Encontrada'], ['applied', 'Postulada'], ['replied', 'Por contestar'], ['accepted', 'Aceptada'], ['rejected', 'Rechazada'], ['expired', 'Vencida']];
const GROUPS: { label: string; of: string[] }[] = [{ label: 'Por contestar', of: ['replied'] }, { label: 'Aceptadas', of: ['accepted'] }, { label: 'Esperando respuesta', of: ['applied', 'found'] }, { label: 'Cerradas', of: ['rejected', 'expired'] }];
const STEPS: [string, string][] = [['todo', 'Por hacer'], ['scripting', 'Guion'], ['filming', 'Grabación'], ['editing', 'Edición'], ['review', 'En revisión'], ['approved', 'Aprobado'], ['delivered', 'Entregado']];
const KIND: Record<string, string> = { quote: 'Cotización', invoice: 'Factura', contract: 'Contrato' };
const DOCST: Record<string, string> = { draft: 'Borrador', sent: 'Enviado', paid: 'Pagada', signed: 'Firmado', accepted: 'Aceptada', cancelled: 'Cancelado' };
const MAILST: Record<string, string> = { draft: 'Borrador', pending_review: 'Por revisar', approved: 'Aprobado', scheduled: 'Programado', sent: 'Enviado', delivered: 'Entregado', opened: 'Abierto', replied: 'Respondido', bounced: 'Rebotó', failed: 'Falló', archived: 'Archivado' };
type Tab = 'oferta' | 'brief' | 'trabajo' | 'correos';
const TABS: [Tab, string][] = [['oferta', 'Oferta'], ['brief', 'Brief'], ['trabajo', 'Trabajo'], ['correos', 'Correos']];
const askable = (cs: Check[]) => cs.filter((c) => c.ask);

/** Cada marca que te ofrece trabajo: qué pide, si te conviene, qué contestar y qué falta entregar o cobrar. */
export function Ofertas() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const id = params.get('o') ?? '';
  const [opps, setOpps] = useState<Opp[] | null>(null);
  const [camps, setCamps] = useState<Camp[]>([]);
  const [dels, setDels] = useState<Deliv[]>([]);
  const [docs, setDocs] = useState<Docu[]>([]);
  const [mails, setMails] = useState<Mail[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [rules, setRules] = useState<Rules>(RULES);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(params.has('marca'));
  useEffect(() => void loadBusiness().then((b) => setRules(rulesOf(b)), () => undefined), []);

  const load = useCallback(async () => {
    const [o, c, d, x, m, s] = await Promise.all([
      supabase.from('opportunities').select(OPP_COLS).order('created_at', { ascending: false }).limit(300),
      supabase.from('campaigns').select('id,title,status,fee,opportunity_id'),
      supabase.from('deliverables').select('id,campaign_id,title,status,due_on').order('created_at').order('title'),
      supabase.from('documents').select('id,kind,number,status,total,opportunity_id,campaign_id').order('created_at'),
      supabase.from('email_drafts').select('id,brand_id,subject,status').is('archived_at', null).order('created_at', { ascending: false }).limit(300),
      loadServices().catch(() => [] as Service[])
    ]);
    if (o.error) return setError('No pude abrir tus ofertas. Revisa tu internet y prueba otra vez.');
    setError('');
    setOpps((o.data ?? []) as unknown as Opp[]);
    setCamps((c.data ?? []) as Camp[]);
    setDels((d.data ?? []) as Deliv[]);
    setDocs((x.data ?? []) as Docu[]);
    setMails((m.data ?? []) as Mail[]);
    setServices(s);
  }, []);
  useEffect(() => void load(), [load]);
  const mine = useMemo(() => mineOf(services), [services]);
  const cur = opps?.find((o) => o.id === id);
  const patch = (oid: string, p: Partial<Opp>) => setOpps((xs) => (xs ?? []).map((x) => (x.id === oid ? { ...x, ...p } : x)));
  const open = (oid: string) => { setAdding(false); setParams(oid ? { o: oid } : {}); window.scrollTo(0, 0); };

  return (
    <div className={`of ${cur || adding ? 'in' : ''}`}>
      <div className="of-head">
        <div>
          <h1 className="h1">Ofertas</h1>
          <p className="lead">Qué te ofrece cada marca, si te conviene y qué contestar.</p>
        </div>
        <button type="button" className="btn pink" onClick={() => { setParams({}); setAdding(true); window.scrollTo(0, 0); }}>Pegar una oferta</button>
      </div>
      {error && <div className="empty">{error} <button type="button" className="btn ghost small" onClick={() => void load()}>Probar otra vez</button></div>}
      {!opps && !error && <p className="muted">Cargando…</p>}
      {opps && (
        <div className="of-grid">
          <nav className="of-list" aria-label="Tus ofertas">
            {!opps.length && <div className="empty">Todavía no tienes ofertas. Pega aquí el correo o mensaje de una marca. Lo que llega por tu portafolio entra solo.</div>}
            {GROUPS.map((g) => {
              const xs = opps.filter((o) => g.of.includes(o.status));
              return xs.length > 0 && (
                <section key={g.label}>
                  <h2>{g.label} <span>{xs.length}</span></h2>
                  <Paged list={xs} id={`of-${g.label}`}>{(ys) => ys.map((o) => <Row key={o.id} o={o} mine={mine} rules={rules} on={o.id === id} onOpen={() => open(o.id)} />)}</Paged>
                </section>
              );
            })}
          </nav>
          <div className="of-main">
            {adding ? <Add brand0={params.get('marca') ?? ''} onClose={() => setAdding(false)} onDone={async (nid) => { await load(); open(nid); }} />
              : cur ? <Detail key={cur.id} o={cur} mine={mine} rules={rules} camps={camps.filter((c) => c.opportunity_id === cur.id)} dels={dels} docs={docs} mails={mails.filter((m) => m.brand_id && m.brand_id === cur.brand_id)} onBack={() => open('')} patch={patch} setDels={setDels} reload={load} />
              : <div className="of-none"><b>Elige una oferta</b><p className="muted">Verás el pago, lo que piden y las preguntas que conviene hacer antes de decir que sí.</p></div>}
          </div>
        </div>
      )}
      {id && opps && !cur && !adding && <p className="muted">Esa oferta ya no está. <button type="button" className="btn ghost small" onClick={() => { open(''); toast('Aquí están todas tus ofertas.'); }}>Ver todas</button></p>}
    </div>
  );
}

function Row({ o, mine, rules, on, onOpen }: { o: Opp; mine: Mine; rules: Rules; on: boolean; onOpen: () => void }) {
  const t = readOffer(textOf(o), o.offer?.fix);
  const pay = wholePay(t);
  const each = eachVideo(t);
  const care = hasOffer(t) ? checksOf(t, mine, rules).filter((c) => c.level === 'ojo' || c.level === 'alto').length : 0;
  return (
    <button type="button" className={`of-row ${on ? 'on' : ''}`} aria-current={on ? 'true' : undefined} onClick={onOpen}>
      <span className="of-ini" aria-hidden="true">{nameOf(o).trim().charAt(0).toUpperCase()}</span>
      <span className="of-who"><b>{nameOf(o)}</b><small>{pay ? `${usd(pay)}${t.month && !t.total ? ' al mes' : ''}` : each ? `${usd(each[0])} por video` : t.perThousand ? 'Pago por vistas' : t.gifted ? 'Solo producto' : 'Pago sin confirmar'}</small></span>
      {care > 0 && <em>{care} {care === 1 ? 'cosa' : 'cosas'} a revisar</em>}
    </button>
  );
}

function Add({ brand0, onClose, onDone }: { brand0: string; onClose: () => void; onDone: (id: string) => Promise<void> }) {
  const toast = useToast();
  const [brand, setBrand] = useState(brand0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  async function go() {
    if (!brand.trim()) return toast('Escribe el nombre de la marca.', 'error');
    if (text.trim().length < 15) return toast('Pega el mensaje que te mandó la marca.', 'error');
    setBusy(true);
    try {
      await onDone(await addOffer(brand.trim(), text.trim()));
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No pude guardar la oferta.', 'error');
      setBusy(false);
    }
  }
  return (
    <div className="card">
      <h2>Pegar una oferta</h2>
      <p className="muted">El correo, el mensaje o el contrato. Se lee aquí mismo, sin mandarlo a otro servicio.</p>
      <label>Marca<input value={brand} onChange={(e) => setBrand(e.target.value)} /></label>
      <PdfButton onText={setText} />
      <label>Lo que te escribieron<textarea rows={10} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <div className="actions">
        <button type="button" className="btn pink" disabled={busy} onClick={() => void go()}>{busy ? 'Leyendo…' : 'Leer la oferta'}</button>
        <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
      </div>
    </div>
  );
}

type DP = { o: Opp; mine: Mine; rules: Rules; camps: Camp[]; dels: Deliv[]; docs: Docu[]; mails: Mail[]; onBack: () => void; patch: (id: string, p: Partial<Opp>) => void; setDels: React.Dispatch<React.SetStateAction<Deliv[]>>; reload: () => Promise<void> };
function Detail({ o, mine, rules, camps, dels, docs, mails, onBack, patch, setDels, reload }: DP) {
  const toast = useToast();
  const nav = useNavigate();
  const [tab, setTab] = useState<Tab>('oferta');
  const [busy, setBusy] = useState(false);
  const text = textOf(o);
  const t = useMemo(() => readOffer(text, o.offer?.fix), [text, o.offer?.fix]);
  const checks = useMemo(() => checksOf(t, mine, rules), [t, mine, rules]);
  const [off, setOff] = useState<Record<string, boolean>>({});
  const isOn = (c: Check) => off[c.key] ?? Boolean(c.on);
  const [lang, setLang] = useState<'es' | 'en'>(() => guessLang(o));
  const mail = replyOf(askable(checks).filter(isOn).map((c) => c.ask!), lang, nameOf(o), contactFor(o).name);
  const [draft, setDraft] = useState(text);
  const [fix, setFix] = useState<{ videos: string; total: string }>({ videos: String(o.offer?.fix?.videos ?? ''), total: String(o.offer?.fix?.total ?? '') });
  const brief = useMemo(() => briefOf(text), [text]);
  const pay = wholePay(t);
  const each = eachVideo(t);
  const care = checks.filter((c) => c.level === 'alto' || c.level === 'ojo');
  const miss = checks.filter((c) => c.level === 'falta');
  const good = checks.filter((c) => c.level === 'bien');
  const mineDels = dels.filter((d) => camps.some((c) => c.id === d.campaign_id));
  const mineDocs = docs.filter((d) => d.opportunity_id === o.id || camps.some((c) => c.id === d.campaign_id));
  const camp = camps[0];

  async function run(f: () => Promise<void>) {
    setBusy(true);
    try { await f(); } catch (e) { toast(e instanceof Error ? e.message : 'No pude guardarlo. Prueba otra vez.', 'error'); }
    setBusy(false);
  }
  const setStatus = (status: string) => run(async () => {
    const { error } = await supabase.from('opportunities').update({ status }).eq('id', o.id);
    if (error) throw new Error(error.message);
    patch(o.id, { status });
  });
  const keep = () => run(async () => {
    const n = (s: string) => { const v = Number(s.replace(',', '.')); return v > 0 ? v : undefined; };
    const f: Fix = { ...(n(fix.videos) ? { videos: n(fix.videos) } : {}), ...(n(fix.total) ? { total: n(fix.total) } : {}) };
    const offer = { ...o.offer, fix: f, ...(draft.trim() !== (o.notes?.trim() ?? '') || o.offer?.text ? { text: draft.trim() } : {}) };
    await saveOffer(o.id, offer);
    patch(o.id, { offer });
    toast('Guardado. Ya lo leí otra vez.');
  });
  const reply = () => run(async () => nav(`/centro/email?d=${await draftReply(o, mail, lang)}`));
  const accept = () => {
    const n = t.videos?.value;
    if (!window.confirm(`¿Aceptar la oferta de ${nameOf(o)}? Se crea la campaña${n ? ` con ${n} ${n === 1 ? 'video' : 'videos'} por entregar` : ''}. No le escribe a la marca: eso lo haces tú.`)) return;
    void run(async () => { await acceptOffer(o); await reload(); setTab('trabajo'); toast('Aceptada. Tu campaña está en Trabajo.'); });
  };
  const step = (d: Deliv, status: string) => run(async () => {
    const { error } = await supabase.from('deliverables').update({ status }).eq('id', d.id);
    if (error) throw new Error(error.message);
    setDels((xs) => xs.map((x) => (x.id === d.id ? { ...x, status } : x)));
  });
  async function copy() {
    try { await navigator.clipboard.writeText(`${mail.greeting}\n\n${mail.body}\n\n${me().first}`); toast('Respuesta copiada.'); } catch { toast('No pude copiar. Mantén presionado el texto.', 'error'); }
  }
  const line = (c: Check) => (
    <li key={c.key} className={`of-check ${c.level}`}>
      <div className="of-top"><span><small>{c.label}</small><b>{c.value}</b></span><em>{c.chip}</em></div>
      {c.note && <p>{c.note}</p>}
      {c.said && <details><summary>Dónde lo dice</summary><q>{c.said}</q></details>}
    </li>
  );

  return (
    <article>
      <button type="button" className="btn ghost small of-back" onClick={onBack}>‹ Todas las ofertas</button>
      <header className="card of-sum">
        <div className="of-title">
          <div><h2>{nameOf(o)}</h2><p className="muted">{[o.brand ? o.title : '', o.source].filter(Boolean).join(' · ')}{o.url && <> · <a href={o.url} target="_blank" rel="noreferrer">Ver enlace</a></>}</p></div>
          <label>Estado<select value={o.status} disabled={busy} onChange={(e) => void setStatus(e.target.value)}>{STATUS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        </div>
        <dl>
          <div><dt>Pago</dt><dd>{pay ? `${usd(pay)}${t.month && !t.total ? ' al mes' : ''}` : t.perThousand ? 'Por vistas' : t.gifted ? 'Producto' : 'Sin dato'}</dd></div>
          <div><dt>Por video</dt><dd>{each ? usd(Math.round(each[0] * 100) / 100) : 'Sin dato'}</dd></div>
          <div><dt>Trabajo</dt><dd>{t.videos ? `${t.videos.value} ${t.videos.value === 1 ? 'video' : 'videos'}` : 'Sin dato'}</dd></div>
          <div><dt>Tu precio</dt><dd>{mine.video ? `${usd(mine.video)} por video` : <Link to="/centro/tarifas">Ponerlo</Link>}</dd></div>
        </dl>
      </header>
      <div className="of-tabs" role="tablist" aria-label="Partes de la oferta">
        {TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}{k === 'trabajo' && mineDels.length > 0 ? ` ${mineDels.filter((d) => ['approved', 'delivered'].includes(d.status)).length}/${mineDels.length}` : k === 'correos' && mails.length ? ` ${mails.length}` : ''}</button>)}
      </div>

      {tab === 'oferta' && (
        <>
          {!text && <div className="empty">Pega abajo lo que te escribió la marca y te digo qué ofrece y qué falta.</div>}
          {text && care.length > 0 && <section className="card"><h2>Ojo con esto</h2><ul className="of-checks">{care.map(line)}</ul></section>}
          {text && miss.length > 0 && <section className="card"><h2>No lo dice</h2><ul className="of-checks">{miss.map(line)}</ul></section>}
          {text && good.length > 0 && <section className="card"><h2>Está claro</h2><ul className="of-checks">{good.map(line)}</ul></section>}
          {text && o.status !== 'rejected' && o.status !== 'expired' && (
            <section className="card">
              <h2>Tu respuesta</h2>
              {askable(checks).length > 0 && <p className="muted">Marca lo que quieres preguntar o pedir.</p>}
              {askable(checks).map((c) => <label key={c.key} className="of-ask"><input type="checkbox" checked={isOn(c)} onChange={(e) => setOff((x) => ({ ...x, [c.key]: e.target.checked }))} /><span>{c.ask![lang]}</span></label>)}
              <div className="of-lang" role="group" aria-label="Idioma de la respuesta">{(['en', 'es'] as const).map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>{l === 'en' ? 'Inglés' : 'Español'}</button>)}</div>
              <div className="of-mail"><b>{mail.subject}</b><p>{mail.greeting}</p><p>{mail.body}</p></div>
              <div className="actions">
                <button type="button" className="btn pink small" disabled={busy} onClick={() => void reply()}>Guardar en Correos</button>
                <Link className="btn dark small" to={quoteUrl(o.id, reviewOf(t), t.videos?.value)}>Cotizar lo que piden</Link>
                <button type="button" className="btn ghost small" onClick={() => void copy()}>Copiar</button>
                {!camp && <button type="button" className="btn ghost small" disabled={busy} onClick={accept}>Aceptar la oferta</button>}
              </div>
              <p className="muted">Se guarda como borrador. Nada se envía hasta que tú lo mandes.</p>
            </section>
          )}
          <details className="card" open={!text}>
            <summary><b>{text ? 'Corregir o cambiar el texto' : 'Lo que te escribieron'}</b></summary>
            <PdfButton onText={setDraft} />
            <label>Lo que te escribieron<textarea rows={9} value={draft} onChange={(e) => setDraft(e.target.value)} /></label>
            <div className="of-two">
              <label>Número de videos<input inputMode="numeric" placeholder={t.videos ? String(t.videos.value) : ''} value={fix.videos} onChange={(e) => setFix({ ...fix, videos: e.target.value })} /></label>
              <label>Pago total (USD)<input inputMode="decimal" placeholder={pay ? String(pay) : ''} value={fix.total} onChange={(e) => setFix({ ...fix, total: e.target.value })} /></label>
            </div>
            <button type="button" className="btn dark small" disabled={busy} onClick={() => void keep()}>Guardar y leer otra vez</button>
          </details>
          <p className="muted">Lo lee con reglas fijas y puede equivocarse. Antes de firmar, lee el contrato completo.</p>
        </>
      )}

      {tab === 'brief' && (
        <section className="card">
          <h2>Lo que piden</h2>
          {brief.todo.length ? <ul className="of-brief">{brief.todo.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="muted">No encontré instrucciones en el texto. Cuando te manden el brief, agrégalo en Oferta › Corregir o cambiar el texto.</p>}
          {brief.avoid.length > 0 && <><h3>Lo que no se puede</h3><ul className="of-brief no">{brief.avoid.map((x) => <li key={x}>{x}</li>)}</ul></>}
          {brief.tags.length > 0 && <><h3>Menciones y etiquetas</h3><p>{brief.tags.join('  ')}</p></>}
          <div className="actions"><Link className="btn dark small" to="/centro/desarrollar">Escribir el guion</Link></div>
        </section>
      )}

      {tab === 'trabajo' && (
        <>
          <section className="card">
            <h2>Entregas</h2>
            {!camp && <><p className="muted">Al aceptar la oferta se crea la campaña con sus entregas.</p>{!['rejected', 'expired'].includes(o.status) && <button type="button" className="btn dark small" disabled={busy} onClick={accept}>{o.status === 'accepted' ? 'Crear la campaña' : 'Aceptar la oferta'}</button>}</>}
            {camp && !mineDels.length && <p className="muted">Esta campaña no tiene entregas anotadas. <Link to="/centro/campanas">Agregarlas en Campañas</Link></p>}
            {mineDels.map((d) => (
              <label key={d.id} className="of-del"><span>{d.title}{d.due_on && <small>Para el {new Date(`${d.due_on}T12:00:00`).toLocaleDateString('es', { day: 'numeric', month: 'short' })}</small>}</span>
                <select value={d.status} disabled={busy} onChange={(e) => void step(d, e.target.value)}>{STEPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              </label>
            ))}
          </section>
          <section className="card">
            <h2>Contrato y pago</h2>
            {!mineDocs.length && <p className="muted">Todavía no hay documentos de esta oferta.</p>}
            {mineDocs.map((d) => <Link key={d.id} className="of-doc" to={`/centro/documentos/${d.id}`}><span><b>{KIND[d.kind] ?? d.kind} {d.number}</b><small>{DOCST[d.status] ?? d.status}</small></span>{d.kind !== 'contract' && d.total !== null && <em>{usd(Number(d.total))}</em>}</Link>)}
            <div className="actions">
              <Link className="btn dark small" to={`/centro/cotizar?opp=${o.id}`}>Cotizar</Link>
              <Link className="btn ghost small" to={`/centro/documentos?nuevo=contract&${camp ? `camp=${camp.id}` : `opp=${o.id}`}`}>Contrato</Link>
              {camp && <Link className="btn ghost small" to={`/centro/documentos?nuevo=invoice&camp=${camp.id}`}>Factura</Link>}
            </div>
          </section>
        </>
      )}

      {tab === 'correos' && (
        <section className="card">
          <h2>Correos con {nameOf(o)}</h2>
          {!mails.length && <p className="muted">Todavía no hay correos guardados para esta marca.</p>}
          {mails.map((m) => <Link key={m.id} className="of-doc" to={`/centro/email?d=${m.id}`}><span><b>{m.subject || 'Sin asunto'}</b><small>{MAILST[m.status] ?? m.status}</small></span></Link>)}
          <p className="muted">Aquí salen los que escribes en tu Centro. Las respuestas que llegan a tu Gmail no: pégalas en la oferta.</p>
        </section>
      )}
    </article>
  );
}
