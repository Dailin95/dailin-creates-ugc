import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadBusiness } from '../lib/docs';
import { quoteUrl, type Check } from '../lib/offer';
import { askText, judge, RULES, rulesOf, tally, type Review, type Rules } from '../lib/review';
import { useToast } from '../lib/toast';
import '../pages/ofertas.css';
import './review.css';

export function Tally({ checks }: { checks: Check[] }) {
  const n = tally(checks);
  return (
    <span className="cr-tally">
      {n.alto > 0 && <i className="alto">{n.alto} {n.alto === 1 ? 'cuidado' : 'cuidados'}</i>}
      {n.ojo > 0 && <i className="ojo">{n.ojo} por negociar</i>}
      {n.bien > 0 && <i className="bien">{n.bien} bien</i>}
    </span>
  );
}
const RANK = { alto: 0, ojo: 1, falta: 2, bien: 3 } as const;

/** El contrato de una marca contra tus reglas, y el mensaje con lo que quieres pedir. Nunca se envía ni se firma nada. */
export function ContractReview({ review, brand, chat, opp }: { review: Review; brand: string; brandId?: string; chat?: string | null; opp?: string }) {
  const toast = useToast();
  const [rules, setRules] = useState<Rules>(RULES);
  const [open, setOpen] = useState(!review.signed);
  const [on, setOn] = useState<Record<string, boolean>>({});
  const [lang, setLang] = useState<'es' | 'en'>('en');
  useEffect(() => void loadBusiness().then((b) => setRules(rulesOf(b)), () => undefined), []);
  const checks = useMemo(() => judge(review, rules).sort((a, b) => RANK[a.level] - RANK[b.level]), [review, rules]);
  const asks = checks.filter((c) => c.ask);
  const picked = asks.filter((c) => on[c.key] ?? Boolean(c.on)).map((c) => c.ask!);
  const text = askText(picked, lang, brand, Boolean(review.signed));
  async function copy() {
    try { await navigator.clipboard.writeText(text); toast('Mensaje copiado.'); } catch { toast('No pude copiar. Mantén presionado el texto.', 'error'); }
  }
  return (
    <div className="cr">
      <button type="button" className="cr-head" aria-expanded={open} onClick={() => setOpen(!open)}><b>Comparado con tus reglas</b><Tally checks={checks} /></button>
      {open && (
        <>
          {review.signed && <p className="cr-signed"><b>Este ya lo firmaste.</b> Puedes preguntarle a la marca, pero no está obligada a cambiarlo.</p>}
          <ul className="of-checks">
            {checks.map((c) => (
              <li key={c.key} className={`of-check ${c.level}`}>
                <div className="of-top"><span><small>{c.label}</small><b>{c.value}</b></span><em>{c.chip}</em></div>
                {c.note && <p>{c.note}</p>}
                {c.said && <details><summary>Dónde lo dice</summary><q>{c.said}</q></details>}
              </li>
            ))}
          </ul>
          {asks.length > 0 && (
            <details className="cr-msg">
              <summary><b>{review.signed ? 'Preguntarle a la marca' : 'Pedir cambios'}</b></summary>
              {asks.map((c) => <label key={c.key} className="of-ask"><input type="checkbox" checked={on[c.key] ?? Boolean(c.on)} onChange={(e) => setOn({ ...on, [c.key]: e.target.checked })} /><span>{c.ask![lang]}</span></label>)}
              <div className="of-lang" role="group" aria-label="Idioma del mensaje">{(['en', 'es'] as const).map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>{l === 'en' ? 'Inglés' : 'Español'}</button>)}</div>
              {picked.length ? <div className="of-mail"><p>{text}</p></div> : <p className="muted">Marca al menos un punto.</p>}
              <div className="actions">
                <button type="button" className="btn dark small" disabled={!picked.length} onClick={() => void copy()}>Copiar mensaje</button>
                {chat && <a className="btn ghost small" href={chat} target="_blank" rel="noreferrer">Abrir en SideShift</a>}
                {opp && !review.signed && <Link className="btn ghost small" to={quoteUrl(opp, review)}>Cotizar lo que piden</Link>}
              </div>
              <p className="muted">No se envía solo: lo mandas tú.</p>
            </details>
          )}
          <p className="muted">Es una guía para decidir, no consejo legal. Antes de firmar, lee el contrato completo.</p>
        </>
      )}
    </div>
  );
}
