import { BrandName } from './BrandName';
import { me } from '../lib/yo';
import { fmtDate, logoUrl, type Lang } from '../lib/docs';
import type { Snapshot } from '../lib/contracts';

export type Signature = { name: string; at: string } | null;
const when = (iso: string, lang: Lang) => new Date(iso).toLocaleString(lang === 'es' ? 'es' : 'en-US', { dateStyle: 'long', timeStyle: 'short' });

/** La hoja del contrato: la misma en el Centro, en el link del cliente y en el PDF. */
export function ContractPaper({ c, signed }: { c: Snapshot; signed?: Signature }) {
  const sent = c.sent;
  const es = c.lang === 'es';
  const client = c.client.company || c.client.name || (es ? 'La Marca' : 'Brand');
  const sig = es ? 'Firma y fecha' : 'Signature & date';
  return (
    <article className="doc-paper" lang={c.lang}>
      <header className="dp-head">
        {c.logo ? <img className="dp-img" src={logoUrl(c.logo)} alt={me().brand} style={{ width: c.logoWidth }} /> : <div className="dp-logo"><BrandName /></div>}
        <div className="dp-meta"><b>{es ? 'N.º' : 'No.'} {c.number}</b><span>{es ? 'Fecha' : 'Date'}: {fmtDate(c.date, c.lang)}</span></div>
      </header>
      <h1 className="dp-title">{c.title}</h1>
      <div className="dp-parties">
        <div className="dp-party"><small>{es ? 'La Creadora' : 'Creator'}</small><b>{c.creator.name}</b><span>{me().brand}</span>{c.creator.email && <span>{c.creator.email}</span>}</div>
        <div className="dp-party"><small>{es ? 'La Marca' : 'Brand'}</small><b>{client}</b>{c.client.name && c.client.name !== client && <span>{c.client.name}</span>}{c.client.email && <span>{c.client.email}</span>}{c.client.address && <span className="pre">{c.client.address}</span>}</div>
      </div>
      <div className="dp-clauses">
        {c.clauses.map((x, i) => <section key={i}><h3>{i + 1}. {x.h}</h3><p className="pre">{x.p}</p></section>)}
      </div>
      <div className="dp-sign">
        <div><span className="line">{sent && <i>{c.creator.name}</i>}</span><b>{c.creator.name}</b><small>{sent ? `${es ? 'Firmado electrónicamente' : 'Signed electronically'} · ${when(sent, c.lang)}` : sig}</small></div>
        <div><span className="line">{signed && <i>{signed.name}</i>}</span><b>{signed?.name ?? client}</b><small>{signed ? `${es ? 'Firmado electrónicamente' : 'Signed electronically'} · ${when(signed.at, c.lang)}` : sig}</small></div>
      </div>
    </article>
  );
}

/** Abre la hoja de impresión solo con el documento (Guardar como PDF). */
export function printPaper() {
  document.body.classList.add('printing-doc');
  const done = () => { document.body.classList.remove('printing-doc'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.setTimeout(() => window.print(), 50);
}
