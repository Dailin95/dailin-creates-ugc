import { contractClauses, fmtDate, money, subtotal, logoUrl, taxAmount, totalOf, TXT, USAGE, type Business, type Doc } from '../lib/docs';

/** La hoja del documento: lo que se ve en pantalla y lo que sale en el PDF. */
export function DocPaper({ doc, biz, brandName }: { doc: Doc; biz: Business; brandName: string }) {
  const d = doc.data;
  const L = doc.lang;
  const t = TXT[L];
  const cur = doc.currency;
  const creator = biz.legalName || 'Dailin Creates UGC';
  const client = d.client.company || brandName || d.client.name;
  const items = d.items.filter((i) => i.desc.trim() || i.price);

  const logo = biz.logo ? <img className="dp-img" src={logoUrl(biz.logo)} alt="Dailin Creates UGC" style={{ width: biz.logoWidth }} /> : <div className="dp-logo">Dailin <i>Creates</i> UGC</div>;
  const fromBlock = (
    <div className="dp-party">
      <small>{t.from}</small>
      <b>{creator}</b>
      {biz.legalName && <span>Dailin Creates UGC</span>}
      {biz.email && <span>{biz.email}</span>}
      {biz.phone && <span>{biz.phone}</span>}
      {biz.address && <span className="pre">{biz.address}</span>}
      {biz.website && <span>{biz.website}</span>}
    </div>
  );
  const toBlock = (
    <div className="dp-party">
      <small>{t.to}</small>
      <b>{client || '—'}</b>
      {d.client.name && d.client.name !== client && <span>{d.client.name}</span>}
      {d.client.email && <span>{d.client.email}</span>}
      {d.client.address && <span className="pre">{d.client.address}</span>}
    </div>
  );

  if (doc.kind === 'contract') {
    const clauses = contractClauses(d, L, { creator, brand: client || '—', total: money(totalOf(d), cur, L), deliverables: items.map((i) => (i.qty > 1 ? `${i.qty} × ${i.desc}` : i.desc)) });
    return (
      <article className="doc-paper" lang={L}>
        <header className="dp-head">
          {logo}
          <div className="dp-meta"><b>{t.number} {doc.number}</b><span>{t.date}: {fmtDate(doc.issued_on, L)}</span></div>
        </header>
        <h1 className="dp-title">{t.contract}</h1>
        <div className="dp-parties">{fromBlock}{toBlock}</div>
        <div className="dp-clauses">
          {clauses.map((c) => (<section key={c.h}><h3>{c.h}</h3><p>{c.p}</p></section>))}
          {d.notes.trim() && <section><h3>{t.notes}</h3><p className="pre">{d.notes}</p></section>}
        </div>
        <div className="dp-sign">
          {[creator, client || (L === 'es' ? 'La Marca' : 'Brand')].map((n) => (
            <div key={n}><span className="line" /><b>{n}</b><small>{L === 'es' ? 'Firma y fecha' : 'Signature & date'}</small></div>
          ))}
        </div>
      </article>
    );
  }

  const isQuote = doc.kind === 'quote';
  return (
    <article className="doc-paper" lang={L}>
      <header className="dp-head">
        {logo}
        <div className="dp-meta">
          <b>{isQuote ? t.quote : t.invoice} {doc.number}</b>
          <span>{t.date}: {fmtDate(doc.issued_on, L)}</span>
          {doc.due_on && <span>{isQuote ? t.valid : t.due}: {fmtDate(doc.due_on, L)}</span>}
        </div>
      </header>
      {doc.status === 'paid' && <div className="dp-stamp">{t.paid}</div>}
      {doc.title && <h1 className="dp-title">{doc.title}</h1>}
      <div className="dp-parties">{fromBlock}{toBlock}</div>

      <table className="dp-items">
        <thead><tr><th>{t.desc}</th><th>{t.qty}</th><th>{t.price}</th><th>{t.amount}</th></tr></thead>
        <tbody>
          {items.map((i, k) => (
            <tr key={k}><td>{i.desc}</td><td>{i.qty}</td><td>{money(i.price, cur, L)}</td><td>{money(i.qty * i.price, cur, L)}</td></tr>
          ))}
        </tbody>
      </table>
      <div className="dp-totals">
        {Number(d.tax) > 0 && (
          <>
            <span>{t.subtotal}</span><b>{money(subtotal(d), cur, L)}</b>
            <span>{t.tax} ({d.tax}%)</span><b>{money(taxAmount(d), cur, L)}</b>
          </>
        )}
        <span className="big">{t.total}</span><b className="big">{money(totalOf(d), cur, L)}</b>
      </div>

      <div className="dp-terms">
        <h3>{t.terms}</h3>
        <dl>
          <dt>{t.usage}</dt><dd>{USAGE[d.usage][L]}</dd>
          {isQuote && <><dt>{t.revisions}</dt><dd>{d.revisions}</dd></>}
          {isQuote && <><dt>{t.delivery}</dt><dd>{t.deliveryV(d.deliveryDays)}</dd></>}
          {isQuote && Number(d.deposit) > 0 && <><dt>{t.deposit}</dt><dd>{t.depositV(d.deposit)}</dd></>}
          {isQuote && <><dt>{t.raw}</dt><dd>{t.rawV(d.rawFootage)}</dd></>}
          {!isQuote && <><dt>{t.pay}</dt><dd>{t.payTerms(d.netDays)}{biz.payment && <span className="pre block">{biz.payment}</span>}</dd></>}
        </dl>
        {d.notes.trim() && (<><h3>{t.notes}</h3><p className="pre">{d.notes}</p></>)}
      </div>
      <footer className="dp-foot">{t.thanks}</footer>
    </article>
  );
}
