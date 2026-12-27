import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ContractReview } from '../components/ContractReview';
import { Paged } from '../components/Paged';
import { ACCOUNT_STATUS, platformName, profileUrl } from '../lib/accounts';
import { STAGES, TABS, firstTab, isWaiting, nextOf, sideshift, type Ficha, type Tab } from '../lib/ficha';
import { loadFicha } from '../lib/fichastore';
import { dayText, draftFollowUp, isOpen, logContact, setDue, workday } from '../lib/followup';
import { eachVideo, readOffer, wholePay } from '../lib/offer';
import { STAGES as STEPS, editScript, postUrl } from '../lib/post';
import { localDay } from '../lib/record';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import './ofertas.css';
import './ficha.css';

const OFFER: Record<string, string> = { found: 'Encontrada', applied: 'Postulada', replied: 'Por contestar', accepted: 'Aceptada', rejected: 'Rechazada', expired: 'Vencida' };
const CAMP: Record<string, string> = { planning: 'Planeación', in_production: 'En producción', review: 'En revisión', delivered: 'Entregada', paid: 'Pagada', cancelled: 'Cancelada' };
const PAPER: Record<string, string> = { draft: 'Borrador', sent: 'Enviado', signed: 'Firmado', expired: 'Vencido', paid: 'Pagada', accepted: 'Aceptada', cancelled: 'Cancelado' };
const DOC: Record<string, string> = { quote: 'Cotización', invoice: 'Factura', contract: 'Contrato' };
const MAIL: Record<string, string> = { draft: 'Borrador', pending_review: 'Por revisar', approved: 'Sin enviar', scheduled: 'Programado', sent: 'Enviado', delivered: 'Entregado', opened: 'Abierto', replied: 'Respondido', bounced: 'Rebotó', failed: 'Falló' };
const TALK: [string, string][] = [['note', 'Nota'], ['dm', 'Mensaje'], ['email', 'Correo'], ['call', 'Llamada'], ['meeting', 'Reunión']];
const cash = (n: number, c = 'USD') => new Intl.NumberFormat('en-US', { style: 'currency', currency: c, maximumFractionDigits: 2, minimumFractionDigits: n % 1 ? 2 : 0 }).format(n);
const web = (w: string) => (/^https?:\/\//i.test(w) ? w : w.startsWith('@') ? `https://instagram.com/${w.slice(1)}` : `https://${w}`);
const day = (at: string) => dayText(localDay(new Date(at)));

function Row({ to, href, title, sub, end }: { to?: string; href?: string; title: string; sub?: string; end?: string }) {
  const body = <><span><b>{title}</b>{sub && <small>{sub}</small>}</span>{end && <em>{end}</em>}</>;
  if (to) return <Link className="fm-row" to={to}>{body}</Link>;
  if (href) return <a className="fm-row" href={href} target="_blank" rel="noreferrer">{body}</a>;
  return <div className="fm-row">{body}</div>;
}
const Block = ({ title, n, children }: { title: string; n?: number; children: ReactNode }) => <section className="card"><h2>{title}{n ? <i>{n}</i> : null}</h2>{children}</section>;

/** La ficha de una marca: qué toca ahora y todo lo suyo en una sola pantalla. */
export function FichaMarca() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const [q, setQ] = useSearchParams();
  const toast = useToast();
  const [f, setF] = useState<Ficha | null | undefined>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [talk, setTalk] = useState({ kind: 'note', text: '' });
  const [person, setPerson] = useState<{ full_name: string; email: string } | null>(null);
  const [notes, setNotes] = useState('');
  const [yes, setYes] = useState('');
  const [asks, setAsks] = useState('');

  const load = useCallback(async () => {
    try {
      const x = await loadFicha(id);
      setF(x);
      setNotes(x?.brand.notes ?? '');
      setError('');
    } catch {
      setError('No pude abrir la ficha. Revisa tu internet y prueba otra vez.');
    }
  }, [id]);
  useEffect(() => { setF(undefined); void load(); }, [load]);

  /** Guarda, y si algo falla lo dice en vez de dar el cambio por hecho. */
  async function run(job: () => Promise<string | null | undefined>, ok?: string): Promise<boolean> {
    setBusy(true);
    let err: string | null | undefined;
    try { err = await job(); } catch { err = 'sin internet'; }
    setBusy(false);
    if (err) { toast('No se pudo guardar. Prueba otra vez.', 'error'); return false; }
    if (ok) toast(ok);
    await load();
    return true;
  }

  const back = <Link className="btn ghost small" to="/centro/marcas">‹ Todas las marcas</Link>;
  if (error && !f) return <div className="fm">{back}<div className="empty fm-gap">{error} <button type="button" className="btn ghost small" onClick={() => void load()}>Probar otra vez</button></div></div>;
  if (f === undefined) return <div className="fm">{back}<p className="muted">Cargando…</p></div>;
  if (f === null) return <div className="fm">{back}<div className="empty fm-gap">Esa marca ya no está.</div></div>;

  const { brand: b, contact: c } = f;
  const next = nextOf(f);
  const side = sideshift(f.offers) ?? (f.inter.some((x) => x.external_id) ? 'https://app.sideshift.app/' : null);
  const tab: Tab = TABS.find(([k]) => k === q.get('t'))?.[0] ?? firstTab(f, next);
  const go = (t: Tab) => setQ((x) => { const n = new URLSearchParams(x); n.set('t', t); return n; }, { replace: true });
  const open = f.offers.find((o) => !['rejected', 'expired'].includes(o.status));
  const read = open && readOffer(open.offer?.text?.trim() || open.notes?.trim() || '', open.offer?.fix);
  const pay = read ? wholePay(read) : null;
  const each = read ? eachVideo(read) : null;
  const today = localDay();
  const soon = f.cal.filter((x) => localDay(new Date(x.starts_at)) >= today);
  const got = f.money.filter((m) => m.kind === 'income' && m.status === 'paid' && m.currency === 'USD').reduce((a, m) => a + Number(m.amount), 0);
  const line = [
    ...f.inter.map((x) => ({ key: x.id, at: x.happened_at, what: x.external_id?.startsWith('msg-') ? (x.from_brand ? `${f.brand.name} por SideShift` : 'Tú por SideShift') : TALK.find(([k]) => k === x.kind)?.[1] ?? 'Nota', text: x.summary, to: '', now: x.from_brand && x.seen === false })),
    ...f.mails.map((m) => ({ key: m.id, at: m.sent_at ?? m.updated_at, what: `Correo · ${MAIL[m.status] ?? m.status}`, text: m.subject || 'Sin asunto', to: `/centro/email?d=${m.id}`, now: false }))
  ].sort((x, y) => y.at.localeCompare(x.at));
  const camp = f.camps[0];
  const loose = f.scripts.filter((s) => !f.pieces.some((x) => x.script_id === s.id));

  const count: Partial<Record<Tab, number>> = { posts: f.pieces.length + loose.length, oferta: f.offers.length + f.camps.length, chat: line.length, pagos: f.papers.length + f.docs.length + f.money.length };

  const stage = (v: string) => run(async () => (await supabase.from('brands').update({ stage: v, updated_at: new Date().toISOString() }).eq('id', id)).error?.message);
  const read1 = () => run(async () => (await supabase.from('interactions').update({ seen: true }).eq('brand_id', id).eq('seen', false)).error?.message, 'Listo, visto');
  const hold = f.camps.find((x) => isWaiting(x, f.offers) && !f.offers.some((o) => o.id === x.opportunity_id && o.status === 'rejected'));
  const said = () => { if (hold) { go('oferta'); setYes(hold.id); } else { const o = f.offers.find((x) => x.external_status === 'Accepted'); if (o) nav(`/centro/ofertas?o=${o.id}`); } };
  const wrote = () => run(() => logContact(id), `Anotado. Te aviso si ${b.name} no contesta.`);
  const later = () => { const d = new Date(); d.setDate(d.getDate() + 7); const x = localDay(workday(d)); return run(() => setDue(id, x), `Listo. Te aviso otra vez el ${dayText(x)}.`); };
  async function prepare() {
    setBusy(true);
    const x = await draftFollowUp(b, c?.last ?? null).catch(() => ({ id: undefined }));
    setBusy(false);
    if (x.id) nav(`/centro/email?d=${x.id}`);
    else toast('No se pudo preparar el correo.', 'error');
  }
  async function addTalk(e: FormEvent) {
    e.preventDefault();
    const summary = talk.text.trim();
    if (!summary) return toast('Escribe qué pasó.', 'error');
    if (await run(async () => (await supabase.from('interactions').insert({ brand_id: id, kind: talk.kind, summary, happened_at: new Date().toISOString() })).error?.message, 'Anotado')) setTalk({ kind: talk.kind, text: '' });
  }
  async function activate(campaign: string) {
    if (await run(async () => (await supabase.rpc('activate_campaign', { p_campaign: campaign, p_asks: asks })).error?.message, 'Campaña activa. Ahora ajusta cada guion a lo que piden.')) { setYes(''); setAsks(''); }
  }
  async function addPerson(e: FormEvent) {
    e.preventDefault();
    if (!person || (!person.full_name.trim() && !person.email.trim())) return toast('Escribe el nombre o el correo.', 'error');
    if (await run(async () => (await supabase.from('brand_contacts').insert({ brand_id: id, full_name: person.full_name.trim() || person.email.trim(), email: person.email.trim() || null })).error?.message, 'Contacto guardado')) setPerson(null);
  }

  return (
    <div className="fm">
      {back}
      <header className="fm-head">
        <span className="fm-ini" aria-hidden="true">{b.name.trim().charAt(0).toUpperCase()}</span>
        <div>
          <h1 className="h1">{b.name}</h1>
          <p className="muted">{b.category}{b.category && b.website ? ' · ' : ''}{b.website && <a href={web(b.website)} target="_blank" rel="noreferrer">{b.website.replace(/^https?:\/\/(www\.)?/, '')}</a>}</p>
        </div>
        <label>Etapa<select value={b.stage} disabled={busy} onChange={(e) => void stage(e.target.value)}>{STAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      </header>

      <section className="card fm-next" aria-label="Lo que toca ahora">
        <small>Lo que toca ahora</small>
        <h2>{next.title}</h2>
        <p>{next.why}</p>
        <div className="actions">
          {next.to && <Link className="btn dark small" to={next.to}>{next.cta}</Link>}
          {next.act === 'mail' && <><button type="button" className="btn dark small" disabled={busy} onClick={() => void prepare()}>Preparar correo</button><button type="button" className="btn ghost small" disabled={busy} onClick={() => void wrote()}>Ya le escribí</button></>}
          {next.act === 'first' && <><Link className="btn dark small" to="/centro/email">Escribir correo</Link><button type="button" className="btn ghost small" disabled={busy} onClick={() => void wrote()}>Ya le escribí</button></>}
          {next.act === 'yes' && <button type="button" className="btn dark small" onClick={said}>Ver qué sigue</button>}
          {side && <a className={`btn small ${next.act === 'sideshift' || next.act === 'seen' ? 'dark' : 'ghost'}`} href={side} target="_blank" rel="noreferrer">{next.act === 'seen' ? 'Contestar en SideShift' : 'Abrir en SideShift'}</a>}
          {next.act === 'seen' && <><button type="button" className="btn ghost small" onClick={() => go('chat')}>Leer completo</button><button type="button" className="btn ghost small" disabled={busy} onClick={() => void read1()}>Ya lo vi</button></>}
          {hold && next.act !== 'yes' && !(tab === 'oferta') && <button type="button" className="btn ghost small" onClick={said}>Me aceptaron</button>}
          {next.act === 'sideshift' && <button type="button" className="btn ghost small" disabled={busy} onClick={() => void later()}>Todavía nada</button>}
        </div>
      </section>

      <dl className={`card fm-sum${tab === 'oferta' ? ' on' : ''}`}>
        <div><dt>Te ofrecen</dt><dd>{pay ? `${cash(pay)}${read?.month && !read.total ? ' al mes' : ''}` : each ? `${cash(each[0])} por video` : read?.perThousand ? 'Por vistas' : 'Sin dato'}{!!pay && each && <small>{cash(Math.round(each[0] * 100) / 100)} por video</small>}</dd></div>
        <div><dt>Has cobrado</dt><dd>{cash(got)}</dd></div>
        <div><dt>Último contacto</dt><dd>{c?.last ? dayText(c.last) : 'Ninguno'}</dd></div>
        <div><dt>Volver a revisar</dt><dd>{isOpen(b.stage) && c?.due ? <input type="date" aria-label="Volver a revisar el" min={today} value={c.due} disabled={busy} onChange={(e) => { const v = e.target.value; if (v) void run(() => setDue(id, v)); }} /> : isOpen(b.stage) && c?.auto ? 'Se revisa solo' : 'Sin fecha'}</dd></div>
      </dl>

      <div className="of-tabs fm-tabs" role="tablist" aria-label="Partes de la ficha">
        {TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => go(k)}>{l}{count[k] ? <i>{count[k]}</i> : null}</button>)}
      </div>

      {tab === 'posts' && (
        <div className="fm-grid" role="tabpanel">
        <Block title="Posts y guiones" n={f.pieces.length + loose.length}>
          {!f.pieces.length && !loose.length && <p className="muted">{camp ? 'Esta campaña no tiene posts todavía.' : 'Los posts salen aquí cuando la marca tiene una campaña.'}</p>}
          {f.pieces.some((x) => x.on_hold) && <p className="muted">Son borradores en espera. No salen con tus posts.</p>}
          <Paged list={f.pieces} id={`fm-posts-${id}`}>{(xs) => xs.map((x) => <Row key={x.id} to={postUrl(x.id)} title={x.title} sub={x.hook ?? undefined} end={x.on_hold ? 'Borrador' : STEPS.find(([k]) => k === x.status)?.[1]} />)}</Paged>
          {loose.map((s) => <Row key={s.id} to={editScript(s.id)} title={s.title} sub={s.hook ?? undefined} end={s.language === 'en' ? 'Inglés' : 'Español'} />)}
        </Block>

        <Block title="Próximas fechas" n={soon.length}>
          {!soon.length && <p className="muted">No hay fechas en el calendario.</p>}
          <Paged list={soon} id={`fm-soon-${id}`} size={5}>{(xs) => xs.map((x) => <Row key={x.id} to={`/centro/calendario?d=${localDay(new Date(x.starts_at))}&e=${x.id}`} title={x.title} sub={new Date(x.starts_at).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })} />)}</Paged>
        </Block>
        </div>
      )}
      {tab === 'oferta' && (
        <div className="fm-grid" role="tabpanel">
        <Block title="Oferta y campaña" n={f.offers.length + f.camps.length}>
          {!f.offers.length && !f.camps.length && <p className="muted">Todavía no te han ofrecido nada.</p>}
          {f.offers.map((o) => <Row key={o.id} to={`/centro/ofertas?o=${o.id}`} title={o.title} sub={[o.status === 'applied' && o.external_status === 'Viewed' ? 'Postulada, ya la vieron' : OFFER[o.status] ?? o.status, o.source].filter(Boolean).join(' · ')} />)}
          {f.camps.map((x) => {
            const ds = f.dels.filter((d) => d.campaign_id === x.id);
            return (
              <div key={x.id}>
                <Row title={x.title} sub={['Campaña', f.offers.some((o) => o.id === x.opportunity_id && o.status === 'rejected') ? 'No te escogieron' : isWaiting(x, f.offers) ? 'Esperando respuesta' : CAMP[x.status] ?? x.status, ds.length ? `${ds.filter((d) => ['approved', 'delivered'].includes(d.status)).length} de ${ds.length} entregas` : ''].filter(Boolean).join(' · ')} end={x.fee ? cash(Number(x.fee), x.currency) : undefined} />
                {isWaiting(x, f.offers) && (yes === x.id ? (
                  <form className="fm-form" onSubmit={(e) => { e.preventDefault(); void activate(x.id); }}>
                    <label>Pega aquí lo que te piden (brief, formato, fechas)<textarea rows={6} value={asks} onChange={(e) => setAsks(e.target.value)} /></label>
                    <p className="muted">Los posts dejan de estar en espera, pero no toman fecha hasta que ajustes y apruebes cada guion.</p>
                    <div className="actions"><button className="btn dark small" disabled={busy}>Activar campaña</button><button type="button" className="btn ghost small" onClick={() => setYes('')}>Cancelar</button></div>
                  </form>
                ) : <div className="actions fm-yes"><button type="button" className="btn pink small" onClick={() => setYes(x.id)}>Me aceptaron</button></div>)}
                {x.brief && <details><summary>Ver todo lo de la campaña</summary><p className="fm-text">{x.brief}</p></details>}
              </div>
            );
          })}
          <div className="actions"><Link className="btn ghost small" to="/centro/ofertas">{f.offers.length ? 'Ir a Ofertas' : 'Pegar una oferta'}</Link></div>
        </Block>
        </div>
      )}
      {tab === 'chat' && (
        <div className="fm-grid fm-chat" role="tabpanel">
      <Block title="Historial" n={line.length}>
        <form className="fm-form fm-talk" onSubmit={addTalk}>
          <label>Qué fue<select value={talk.kind} onChange={(e) => setTalk({ ...talk, kind: e.target.value })}>{TALK.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label>Qué pasó<input value={talk.text} onChange={(e) => setTalk({ ...talk, text: e.target.value })} /></label>
          <button className="btn dark small" disabled={busy}>Anotar</button>
        </form>
        {!line.length && <p className="muted">Todavía no hay nada anotado.</p>}
        <Paged list={line} id={`fm-line-${id}`}>{(xs) => <ol className="fm-line">
          {xs.map((x) => {
            const [first, ...rest] = x.text.split('\n');
            const more = rest.join('\n').trim();
            return (
              <li key={x.key} className={x.now ? 'now' : undefined}>
                <small>{day(x.at)} · {x.what}</small>
                {x.to ? <Link to={x.to}>{x.text}</Link> : <p>{first}</p>}
                {!x.to && more && <details><summary>Leer completo</summary><p className="fm-text">{more}</p></details>}
              </li>
            );
          })}
        </ol>}</Paged>
        {side && f.sync && <p className="muted">SideShift: revisado el {new Date(f.sync.last_at).toLocaleString('es', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}.{Date.now() - Date.parse(f.sync.last_at) > 3 * 864e5 && ' Hace días que no se revisa: mira tú el chat.'}</p>}
        <p className="muted">Lo que te contesten por Gmail no entra solo: anótalo aquí.</p>
      </Block>

        <Block title="Contactos y cuentas" n={f.people.length + f.accounts.length}>
          {!f.people.length && !f.accounts.length && <p className="muted">{side ? 'Con esta marca hablas por el chat de SideShift.' : 'Todavía no hay contactos.'}</p>}
          {f.people.map((p) => <Row key={p.id} href={p.email ? `mailto:${p.email}` : undefined} title={p.full_name || p.email || 'Sin nombre'} sub={[p.role, p.full_name && p.full_name !== p.email ? p.email : ''].filter(Boolean).join(' · ') || undefined} />)}
          {f.accounts.map((a) => <Row key={a.id} href={profileUrl(a) || undefined} title={`@${a.handle}`} sub={platformName(a.platform)} end={ACCOUNT_STATUS.find(([k]) => k === a.status)?.[1]} />)}
          {person ? (
            <form className="fm-form" onSubmit={addPerson}>
              <label>Nombre<input value={person.full_name} onChange={(e) => setPerson({ ...person, full_name: e.target.value })} /></label>
              <label>Correo<input type="email" inputMode="email" value={person.email} onChange={(e) => setPerson({ ...person, email: e.target.value })} /></label>
              <div className="actions"><button className="btn dark small" disabled={busy}>Guardar contacto</button><button type="button" className="btn ghost small" onClick={() => setPerson(null)}>Cancelar</button></div>
            </form>
          ) : <div className="actions"><button type="button" className="btn ghost small" onClick={() => setPerson({ full_name: '', email: '' })}>+ Contacto</button><Link className="btn ghost small" to="/centro/cuentas">Cuentas</Link></div>}
        </Block>
        </div>
      )}
      {tab === 'pagos' && (
        <div className="fm-grid" role="tabpanel">
        <Block title="Contrato y pagos" n={f.papers.length + f.docs.length + f.money.length}>
          {side && f.sync?.held && <p className="fm-hold"><b>SideShift tiene tus retiros en pausa.</b> {f.sync.held}</p>}
          {!f.papers.length && !f.docs.length && !f.money.length && <p className="muted">Todavía no hay contrato ni pagos.</p>}
          {f.papers.map((p) => (
            <div key={p.id}>
              <Row title={p.title} sub={[p.external_status === 'pending' ? 'Firmado por ti, falta la marca' : p.external_status === 'received' ? 'Te lo mandaron, sin firmar' : PAPER[p.status] ?? p.status, p.signed_on ? dayText(p.signed_on) : ''].filter(Boolean).join(' · ')} />
              {p.review && <ContractReview review={p.review} brand={b.name} brandId={id} chat={side} opp={open?.id} />}
              {p.usage_terms && <details><summary>Qué aceptaste</summary><p className="fm-text">{p.usage_terms}</p></details>}
            </div>
          ))}
          {f.docs.map((d) => <Row key={d.id} to={`/centro/documentos/${d.id}`} title={`${DOC[d.kind] ?? d.kind} ${d.number}`} sub={PAPER[d.status] ?? d.status} end={d.kind !== 'contract' && d.total !== null ? cash(Number(d.total), d.currency) : undefined} />)}
          {f.money.map((m) => <Row key={m.id} to="/centro/finanzas" title={m.description || 'Movimiento'} sub={`${m.kind === 'income' ? 'Ingreso' : 'Gasto'} · ${m.status === 'paid' ? 'Pagado' : 'Pendiente'}`} end={cash(Number(m.amount), m.currency)} />)}
          <div className="actions">
            <Link className="btn ghost small" to={open ? `/centro/ofertas?o=${open.id}` : `/centro/ofertas?marca=${encodeURIComponent(b.name)}`}>Subir contrato</Link>
            {f.offers[0] && <Link className="btn ghost small" to={`/centro/cotizar?opp=${f.offers[0].id}`}>Cotizar</Link>}
            {camp && <Link className="btn ghost small" to={`/centro/documentos?nuevo=contract&camp=${camp.id}`}>Contrato</Link>}
            {camp && <Link className="btn ghost small" to={`/centro/documentos?nuevo=invoice&camp=${camp.id}`}>Factura</Link>}
          </div>
        </Block>
        </div>
      )}
      {tab === 'notas' && (
        <div className="fm-grid" role="tabpanel">
        <Block title="Mis notas">
          <label className="fm-form">Solo las ves tú<textarea rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
          <div className="actions"><button type="button" className="btn dark small" disabled={busy || notes.trim() === (b.notes ?? '').trim()} onClick={() => void run(async () => (await supabase.from('brands').update({ notes: notes.trim() || null }).eq('id', id)).error?.message, 'Notas guardadas')}>Guardar notas</button></div>
        </Block>
        </div>
      )}
    </div>
  );
}
