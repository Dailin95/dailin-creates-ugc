import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { clientOf, daysToPay, initials, inTab, isLate, mainCurrency, months, whenOf, type Tab } from '../lib/cobros';
import { money, STATUS_ES, type Doc } from '../lib/docs';
import { Pager, usePages } from './Pager';
import { PayLink } from './PayLink';
import './cobros.css';

const TABS: [Tab, string][] = [['all', 'Todas'], ['sent', 'Por cobrar'], ['late', 'Vencidas'], ['paid', 'Pagadas']];
const WIDE = '(min-width:744px)';
function useWide() {
  const [w, set] = useState(() => matchMedia(WIDE).matches);
  useEffect(() => {
    const q = matchMedia(WIDE);
    const on = () => set(q.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  return w;
}
const Face = ({ name }: { name: string }) => <i className="cb-face" aria-hidden="true">{initials(name)}</i>;

type Props = { rows: Doc[] | null; busy: string; canSend: boolean; sel: string | null; onSel: (id: string | null) => void; onNew: () => void; onSend: (d: Doc) => void; onThanks: (d: Doc) => void };

/** Cobros en tablero (referencia de Dailin, 2027-01-01): números arriba, lista a un lado y la factura al otro. */
export function CobrosBoard({ rows, busy, canSend, sel, onSel, onNew, onSend, onThanks }: Props) {
  const wide = useWide();
  const [tab, setTab] = useState<Tab>('all');
  const list = rows ?? [];
  const cur = mainCurrency(list);
  const sum = (f: (d: Doc) => boolean) => {
    const m = new Map<string, number>();
    for (const d of list) if (f(d)) m.set(d.currency, (m.get(d.currency) ?? 0) + Number(d.total));
    return [...m].map(([c, n]) => money(n, c, 'es')).join(' + ') || money(0, cur, 'es');
  };
  const wait = daysToPay(list);
  const line = months(list, cur);
  const shown = list.filter((d) => inTab(d, tab));
  const pages = usePages(shown, `cobros-${tab}`);
  const on = shown.find((d) => d.id === sel) ?? (wide ? pages.shown[0] : undefined);
  const load = rows === null;
  const detail = on && <Detail key={on.id} d={on} busy={busy} canSend={canSend} onSend={onSend} onThanks={onThanks} />;

  // La factura recién hecha puede no estar en la pestaña abierta.
  useEffect(() => { if (sel && rows && !rows.some((d) => d.id === sel && inTab(d, tab))) setTab('all'); }, [sel, rows]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="cb" aria-label="Tus cobros">
      <header className="cb-top">
        <h1 className="h1">Cobros</h1>
        <div><Link to="/centro/cobros/correos" className="cb-pill">Mis correos</Link><button type="button" className="cb-pill white" onClick={onNew}>+ Nuevo cobro</button></div>
      </header>

      <div className="cb-nums">
        <div className="cb-box">
          <dl>
            <div><dt>Vencido</dt><dd>{load ? '…' : sum((d) => isLate(d))}</dd></div>
            <div><dt>Por cobrar</dt><dd>{load ? '…' : sum((d) => d.status === 'sent')}</dd></div>
            <div><dt>Tardan en pagarte</dt><dd>{load ? '…' : wait === null ? 'Sin pagos' : wait === 0 ? 'El mismo día' : <>{wait} <small>{wait === 1 ? 'día' : 'días'}</small></>}</dd></div>
          </dl>
          <p className="cb-cap">Lo que ya te pagaron de cada mes</p>
          <ol className="cb-line" aria-label="Facturado por mes">
            {line.map((m) => (
              <li key={m.key}>
                <span>{m.label}</span>
                <b role="img" aria-label={m.billed ? `${money(m.paid, cur, 'es')} pagados de ${money(m.billed, cur, 'es')}` : 'Sin facturas'}><i style={{ width: `${m.billed ? (m.paid / m.billed) * 100 : 0}%` }} className={m.billed ? '' : 'none'} /></b>
                <em>{m.who.slice(0, 3).map((w) => <Face key={w} name={w} />)}{m.who.length > 3 && <i className="cb-face">+{m.who.length - 3}</i>}</em>
              </li>
            ))}
          </ol>
        </div>
        <div className="cb-box cb-got">
          <dl><div><dt>Cobrado</dt><dd>{load ? '…' : sum((d) => d.status === 'paid')}</dd></div></dl>
          <ul aria-label="Cobrado por mes">{line.slice(-3).map((m, i) => <li key={m.key} className={i === 2 ? 'on' : ''}><span>{m.label}</span><b>{new Intl.NumberFormat('es-US', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(m.got)}</b></li>)}</ul>
        </div>
      </div>

      <div className="cb-sheet">
        <nav className="cb-tabs" aria-label="Filtrar facturas">
          {TABS.map(([t, l]) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => { setTab(t); onSel(null); }}>{l}{t !== 'all' && <i>{list.filter((d) => inTab(d, t)).length}</i>}</button>)}
        </nav>
        {load ? <p className="cb-none">Cargando…</p> : !shown.length ? (
          <div className="cb-none"><p>{list.length ? 'No tienes facturas aquí.' : 'Aquí verás a quién le cobraste y quién ya pagó.'}</p>{!list.length && <button type="button" className="cb-pill navy" onClick={onNew}>+ Nuevo cobro</button>}</div>
        ) : (
          <div className="cb-two">
            <div>
              <h2>Tus facturas</h2>
              <ul className="cb-list">
                {pages.shown.map((d) => {
                  const here = on?.id === d.id;
                  return (
                    <li key={d.id}>
                      <button type="button" className={`cb-row${here ? ' on' : ''}`} aria-expanded={wide ? undefined : here} aria-pressed={wide ? here : undefined} onClick={() => onSel(here && !wide ? null : d.id)}>
                        <Face name={clientOf(d)} />
                        <span><b>{clientOf(d)}</b><small className={isLate(d) ? 'late' : ''}>{whenOf(d)}</small></span>
                        <strong>{money(Number(d.total), d.currency, 'es')}</strong>
                      </button>
                      {here && !wide && detail}
                    </li>
                  );
                })}
              </ul>
              <Pager {...pages} />
            </div>
            {wide && detail}
          </div>
        )}
      </div>
    </section>
  );
}

function Detail({ d, busy, canSend, onSend, onThanks }: { d: Doc; busy: string; canSend: boolean; onSend: (d: Doc) => void; onThanks: (d: Doc) => void }) {
  const [link, setLink] = useState(false);
  const c = d.data.client;
  const late = isLate(d);
  const mine = busy === d.id;
  return (
    <article className="cb-det" aria-label={`Factura ${d.number}`}>
      <dl className="cb-who">
        <div><dt>Factura</dt><dd>{d.number} <span className={`cb-st ${late ? 'late' : d.status}`}>{late ? 'Vencida' : STATUS_ES[d.status]}</span></dd></div>
        <div><dt>Cliente</dt><dd>{clientOf(d)}{c.company && c.name && <small>{c.name}</small>}{c.email && c.email !== clientOf(d) && <small>{c.email}</small>}</dd></div>
      </dl>
      <ul className="cb-items">{d.data.items.map((it, i) => <li key={i}><b>{money((Number(it.qty) || 0) * (Number(it.price) || 0), d.currency, 'es')}</b><span>{it.qty > 1 ? `${it.qty} × ` : ''}{it.desc || 'Sin nombre'}</span></li>)}</ul>
      <p className="cb-mail">{d.status === 'paid' ? (d.thanks_at ? 'Ya le diste las gracias por correo.' : 'Falta darle las gracias.') : d.emailed_at ? `Correo enviado el ${new Date(d.emailed_at).toLocaleDateString('es', { day: 'numeric', month: 'long' })}.` : 'Sin enviar por correo.'}</p>
      {link && d.stripe_link_url && <PayLink url={d.stripe_link_url} label={`Factura ${d.number}`} />}
      <div className="cb-foot">
        <p><small>Total</small><b>{money(Number(d.total), d.currency, 'es')}</b></p>
        <div>
          <Link className="cb-pill" to={`/centro/documentos/${d.id}`}>Ver factura</Link>
          {d.status === 'sent' && d.stripe_link_url && <button type="button" className="cb-pill" aria-expanded={link} onClick={() => setLink(!link)}>Link de pago</button>}
          {d.status === 'paid' && c.email && <button type="button" className={`cb-pill${d.thanks_at ? '' : ' pop'}`} disabled={Boolean(busy)} onClick={() => onThanks(d)}>{mine ? 'Enviando…' : d.thanks_at ? 'Reenviar gracias' : 'Enviar gracias'}</button>}
          {d.status === 'sent' && c.email && <button type="button" className="cb-pill pop" disabled={!canSend || Boolean(busy)} onClick={() => onSend(d)}>{mine ? 'Enviando…' : d.emailed_at ? 'Reenviar' : 'Enviar por correo'}</button>}
        </div>
      </div>
    </article>
  );
}
