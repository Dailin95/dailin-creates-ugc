import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadBusiness, saveBusiness } from '../lib/docs';
import { judge, RULES, rulesOf, tally, type Review, type Rules } from '../lib/review';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { Tally } from './ContractReview';
import { Paged } from './Paged';
import '../pages/ofertas.css';
import './review.css';

type Row = { id: string; title: string; status: string; brand_id: string | null; review: Review; brand: { name: string } | null };
const FIELDS: [keyof Rules, string, number][] = [['revisions', 'Revisiones por video', 20], ['deliveryDays', 'Días hábiles para entregar', 120], ['deposit', 'Anticipo (%)', 100], ['usage', 'Anuncios, cada 3 meses (%)', 500], ['raw', 'Material en bruto (%)', 500]];

/** Contratos que te mandan las marcas, los más delicados primero, y las reglas con que se comparan. */
export function ContractsIn() {
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [rules, setRules] = useState<Rules>(RULES);
  const [form, setForm] = useState<Record<string, string> | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void loadBusiness().then((b) => setRules(rulesOf(b)), () => undefined);
    void supabase.from('contracts').select('id,title,status,brand_id,review,brand:brands(name)').not('review', 'is', null).neq('status', 'expired').then(({ data }) => setRows((data ?? []) as unknown as Row[]));
  }, []);
  async function save() {
    if (!form) return;
    setBusy(true);
    const n = (k: keyof Rules, max: number) => Math.min(max, Math.max(0, Number(form[k].replace(',', '.')) || 0));
    const next = Object.fromEntries(FIELDS.map(([k, , max]) => [k, n(k, max)])) as Rules;
    const err = await saveBusiness({ ...(await loadBusiness()), quote: { usage: next.usage, raw: next.raw }, rules: { revisions: next.revisions, deliveryDays: next.deliveryDays, deposit: next.deposit } });
    setBusy(false);
    if (err) return toast(`No se guardó: ${err}`, 'error');
    setRules(next);
    setForm(null);
    toast('Reglas guardadas. Ya comparé todo otra vez.');
  }
  const list = (rows ?? []).map((r) => ({ ...r, checks: judge(r.review, rules) })).sort((a, b) => Number(Boolean(a.review.signed)) - Number(Boolean(b.review.signed)) || tally(b.checks).alto - tally(a.checks).alto || (a.brand?.name ?? '').localeCompare(b.brand?.name ?? ''));
  return (
    <>
      <h2 className="pay-h">Los que te mandan</h2>
      <div className="card cr-rules">
        <div className="cr-rh"><h3>Tus reglas</h3>{!form && <button type="button" className="btn ghost small" onClick={() => setForm(Object.fromEntries(FIELDS.map(([k]) => [k, String(rules[k])])))}>Cambiar</button>}</div>
        {form ? (
          <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
            <div className="cr-fields">{FIELDS.map(([k, l]) => <label key={k}>{l}<input inputMode="decimal" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></label>)}</div>
            <div className="actions"><button className="btn dark small" disabled={busy}>Guardar reglas</button><button type="button" className="btn ghost small" onClick={() => setForm(null)}>Cancelar</button></div>
          </form>
        ) : <p>{rules.revisions} {rules.revisions === 1 ? 'revisión' : 'revisiones'} · {rules.deliveryDays} días hábiles · {rules.deposit}% de anticipo · anuncios {rules.usage}% cada 3 meses · material en bruto {rules.raw}%</p>}
        <ul><li>La exclusividad siempre se paga.</li><li>Nada de derechos para siempre sin cobrarlo aparte.</li></ul>
      </div>
      {rows?.length === 0 && <div className="empty">Aquí salen los contratos de SideShift y de tu correo cuando los lea. Para leer uno ahora, <Link to="/centro/ofertas?marca=">sube el PDF</Link>.</div>}
      {list.length > 0 && (
        <div className="card cr-list">
          <Paged list={list} id="contratos-in">{(xs) => xs.map((r) => (
            <Link key={r.id} to={r.brand_id ? `/centro/marcas/${r.brand_id}?t=pagos` : '/centro/marcas'}>
              <span><b>{r.brand?.name ?? r.title}</b><small>{r.title.replace(/^SideShift · /, '')}{r.review.signed ? ' · ya firmado' : ' · sin firmar'}</small></span>
              <Tally checks={r.checks} />
            </Link>
          ))}</Paged>
        </div>
      )}
      {list.length > 0 && <p><Link className="btn ghost small" to="/centro/ofertas?marca=">Subir un contrato en PDF</Link></p>}
    </>
  );
}
