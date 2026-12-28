import { SALE } from '../lib/edicion';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { printPaper } from '../components/ContractPaper';
import { DocPaper } from '../components/DocPaper';
import { addDays, contactFromNotes, EMPTY_BUSINESS, EMPTY_DATA, loadBusiness, money, nextNumber, saveBusiness, today, totalOf, type Business, type Doc, type DocData, type Lang } from '../lib/docs';
import { pay } from '../lib/pay';
import { othersOf, quoteItems, singleOf, type Pick } from '../lib/quote';
import { rulesOf } from '../lib/review';
import { loadServices, type Service } from '../lib/services';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import './docs.css';
import './cotizador.css';

type Brand = { id: string; name: string };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TERMS = { revisions: EMPTY_DATA.revisions, deliveryDays: EMPTY_DATA.deliveryDays, deposit: EMPTY_DATA.deposit, validDays: EMPTY_DATA.validDays };
const NO_ONE = { company: '', name: '', email: '' };
const START: Pick = { qty: 3, price: 0, usage: false, usagePct: 0, months: 3, raw: false, rawPct: 0, others: [] };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Cotizar en una pantalla: cuántos videos, extras, total al momento, y sale por correo o en PDF. */
export function Cotizador() {
  const toast = useToast();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const opp = params.get('opp');
  // Lo que pidió la marca, si viene de una oferta o de un contrato.
  const asked = useRef({ q: Number(params.get('q')) || 0, m: Number(params.get('m')) || 0, raw: params.get('raw') === '1' }).current;
  const [services, setServices] = useState<Service[] | null>(null);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [biz, setBiz] = useState<Business>(EMPTY_BUSINESS);
  const [pick, setPick] = useState<Pick>(START);
  const [client, setClient] = useState(NO_ONE);
  const [lang, setLang] = useState<Lang>('es');
  const [terms, setTerms] = useState(TERMS);
  const [notes, setNotes] = useState('');
  const [saved, setSaved] = useState<{ id: string; number: string } | null>(null);
  const [sent, setSent] = useState<{ id: string; to: string } | null>(null);
  const [busy, setBusy] = useState('');
  const [sheet, setSheet] = useState(false);
  const pct = useRef<{ usage: number; raw: number } | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    void (async () => {
      try {
        const [s, b, br, o] = await Promise.all([
          loadServices(),
          loadBusiness(),
          supabase.from('brands').select('id,name').order('name'),
          opp ? supabase.from('opportunities').select('brand_id,notes').eq('id', opp).maybeSingle() : null
        ]);
        const list = (br.data ?? []) as Brand[];
        setBrands(list);
        setBiz(b);
        setPick((p) => ({ ...p, price: singleOf(s)?.base_rate ?? 0, usagePct: b.quote?.usage ?? 0, rawPct: b.quote?.raw ?? 0, qty: asked.q ? Math.min(60, asked.q) : p.qty, usage: asked.m > 0, months: asked.m === 6 || asked.m === 12 ? asked.m : 3, raw: asked.raw }));
        const r = rulesOf(b);
        setTerms((x) => ({ ...x, revisions: r.revisions, deliveryDays: r.deliveryDays, deposit: r.deposit }));
        setServices(s);
        const row = o?.data as { brand_id: string | null; notes: string | null } | null | undefined;
        if (row) {
          const from = contactFromNotes(row.notes);
          const brand = list.find((x) => x.id === row.brand_id);
          setClient({ company: brand?.name ?? '', ...from });
          if (brand && !from.email) await contact(brand);
        }
      } catch (e) {
        toast((e as Error).message, 'error');
      }
    })();
  }, [opp, toast, asked]);

  /** Llena la persona y el correo con el contacto guardado de la marca. No pisa lo que ya escribió. */
  async function contact(b: Brand) {
    const { data } = await supabase.from('brand_contacts').select('full_name,email').eq('brand_id', b.id).not('email', 'is', null).order('created_at').limit(1);
    const c = ((data ?? []) as { full_name: string | null; email: string }[])[0];
    if (c) setClient((x) => (x.company === b.name && !x.email ? { ...x, name: x.name || c.full_name || '', email: c.email } : x));
  }

  /** Los % se quedan guardados para la próxima cotización. */
  async function savePct() {
    window.clearTimeout(timer.current);
    const next = pct.current;
    if (!next) return;
    pct.current = null;
    const err = await saveBusiness({ ...(await loadBusiness()), quote: next });
    if (err) toast(`No se guardó el porcentaje: ${err}`, 'error');
  }
  const savePctRef = useRef(savePct);
  savePctRef.current = savePct;
  useEffect(() => () => void savePctRef.current(), []);
  function setPct(k: 'usagePct' | 'rawPct', v: number) {
    const next = { ...pick, [k]: Math.min(500, Math.max(0, v || 0)) };
    setPick(next);
    pct.current = { usage: next.usagePct, raw: next.rawPct };
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void savePctRef.current(), 800);
  }

  if (!services) return <div className="skeleton" />;

  const items = quoteItems(pick, services, lang);
  const more = othersOf(services);
  const brand = brands.find((b) => b.name.trim().toLowerCase() === client.company.trim().toLowerCase());
  const issued = today();
  const data: DocData = {
    ...EMPTY_DATA, ...terms, notes, items,
    client: { name: client.name.trim(), company: client.company.trim(), email: client.email.trim(), address: '' },
    usage: !pick.usage ? 'organic' : pick.months === 12 ? 'paid365' : pick.months === 6 ? 'paid180' : 'paid90',
    rawFootage: pick.raw
  };
  const total = totalOf(data);
  const doc = { kind: 'quote', number: saved?.number ?? '', status: 'draft', lang, title: null, currency: 'USD', total, data, issued_on: issued, due_on: addDays(issued, terms.validDays) } as Doc;
  const set = (p: Partial<Pick>) => setPick({ ...pick, ...p });

  function ready(): boolean {
    const no = !items.length ? 'Elige al menos un video o un extra' : pick.qty > 0 && !(pick.price > 0) ? 'Ponle precio al video' : pick.usage && !pick.usagePct ? 'Escribe el % de los derechos para anuncios' : pick.raw && !pick.rawPct ? 'Escribe el % del material en bruto' : pick.qty === 0 && (pick.usage || pick.raw) ? 'Los derechos y el material en bruto van con al menos un video' : '';
    if (no) toast(no, 'error');
    return !no;
  }

  /** Una sola cotización por pantalla: si el envío falla, el siguiente intento usa la misma. */
  async function save(): Promise<{ id: string; number: string }> {
    const row = { lang, currency: 'USD', brand_id: brand?.id ?? null, opportunity_id: opp, data, total, issued_on: issued, due_on: doc.due_on, updated_at: new Date().toISOString() };
    if (saved) {
      const { error } = await supabase.from('documents').update(row).eq('id', saved.id);
      if (error) throw new Error(error.message);
      return saved;
    }
    const number = await nextNumber('quote');
    const { data: made, error } = await supabase.from('documents').insert({ ...row, kind: 'quote', number }).select('id').single();
    if (error) throw new Error(error.message);
    const s = { id: (made as { id: string }).id, number };
    flushSync(() => setSaved(s));
    return s;
  }

  async function run(what: 'send' | 'pdf' | 'more') {
    if (!ready()) return;
    if (what === 'send') {
      if (!EMAIL.test(data.client.email)) return toast('Escribe el correo de la marca', 'error');
      if (!window.confirm(`¿Enviar la cotización de ${money(total, 'USD', 'es')} a ${data.client.email}?`)) return;
    }
    setBusy(what);
    try {
      const s = await save();
      if (what === 'more') return nav(`/centro/documentos/${s.id}`);
      if (what === 'pdf') printPaper();
      else {
        const r = await pay('quote-send', s.id);
        setSent({ id: s.id, to: r.to ?? data.client.email });
        setSaved(null);
        window.scrollTo({ top: 0 });
      }
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setBusy('');
  }

  if (sent) return (
    <div className="docs">
      <h1 className="h1">Cotización enviada</h1>
      <p className="lead">Salió a {sent.to}. Si la marca responde, te llega a tu correo.</p>
      <div className="doc-actions">
        <Link className="btn pink" to={`/centro/documentos/${sent.id}`}>Ver la cotización</Link>
        <button type="button" className="btn ghost" onClick={() => { setSent(null); setClient(NO_ONE); setNotes(''); if (opp) nav('/centro/cotizar', { replace: true }); }}>Hacer otra</button>
      </div>
    </div>
  );

  const extra = (on: 'usage' | 'raw', p: 'usagePct' | 'rawPct', title: string, sub: string, per = '') => (
    <div className="cz-x">
      <label className="cz-check"><input type="checkbox" checked={pick[on]} onChange={(e) => set({ [on]: e.target.checked })} /><span><b>{title}</b><small>{sub}</small></span></label>
      <label className="cz-pct"><span aria-hidden="true">+</span><input type="number" inputMode="decimal" min={0} max={500} aria-label={`Porcentaje: ${title}${per ? ` ${per}` : ''}`} placeholder="0" value={pick[p] || ''} onChange={(e) => setPct(p, Number(e.target.value))} /><span aria-hidden="true">%</span></label>
    </div>
  );

  return (
    <div className="docs cz">
      <h1 className="h1">Cotizar</h1>
      <div className="cz-grid">
        <form className="card form doc-form cz-form" onSubmit={(e) => { e.preventDefault(); void run(SALE ? 'pdf' : 'send'); }}>
          <div className="cz-line">
            <span id="cz-q">Videos UGC</span>
            <div className="cz-step" role="group" aria-labelledby="cz-q">
              <button type="button" aria-label="Un video menos" disabled={pick.qty === 0} onClick={() => set({ qty: pick.qty - 1 })}>−</button>
              <output aria-live="polite">{pick.qty}</output>
              <button type="button" aria-label="Un video más" disabled={pick.qty >= 60} onClick={() => set({ qty: pick.qty + 1 })}>+</button>
            </div>
          </div>
          <label className="cz-line"><span>Precio por video</span>
            <span className="cz-price">$<input type="number" inputMode="decimal" min={0} step="0.01" value={pick.price || ''} placeholder="0" onChange={(e) => set({ price: Math.max(0, Number(e.target.value)) })} /></span>
          </label>
          {extra('usage', 'usagePct', 'Derechos para anuncios', `La marca usa tus videos en anuncios por ${pick.months} meses`, 'por 3 meses')}
          {pick.usage && (
            <div className="cz-months" role="group" aria-label="Meses de anuncios">
              {([3, 6, 12] as const).map((m) => <button key={m} type="button" aria-pressed={pick.months === m} onClick={() => set({ months: m })}>{m} meses</button>)}
            </div>
          )}
          {extra('raw', 'rawPct', 'Material en bruto', 'Entregas también las tomas sin editar')}
          {more.map((s) => (
            <div key={s.id} className="cz-x">
              <label className="cz-check"><input type="checkbox" checked={pick.others.includes(s.id)} onChange={(e) => set({ others: e.target.checked ? [...pick.others, s.id] : pick.others.filter((x) => x !== s.id) })} /><span><b>{s.name}</b></span></label>
              <span className="cz-amt">{money(s.base_rate!, 'USD', 'es')}</span>
            </div>
          ))}

          <p className="cz-mini" aria-hidden="true"><span>Total</span><b>{money(total, 'USD', 'es')}</b></p>

          <h3>¿Para quién?</h3>
          <label>Marca
            <input list="cz-brands" autoComplete="off" value={client.company} onChange={(e) => {
              const v = e.target.value;
              setClient({ ...client, company: v });
              const b = brands.find((x) => x.name === v);
              if (b) void contact(b);
            }} />
          </label>
          <datalist id="cz-brands">{brands.map((b) => <option key={b.id} value={b.name} />)}</datalist>
          <div className="two">
            <label>Persona (opcional)<input value={client.name} onChange={(e) => setClient({ ...client, name: e.target.value })} /></label>
            <label>Idioma<select value={lang} onChange={(e) => setLang(e.target.value as Lang)}><option value="es">Español</option><option value="en">English</option></select></label>
          </div>
          <label>Correo<input type="email" autoCapitalize="none" autoComplete="off" value={client.email} onChange={(e) => setClient({ ...client, email: e.target.value })} /></label>

          <details className="cz-terms">
            <summary><b>Condiciones</b><small>{plural(terms.revisions, 'revisión', 'revisiones')} · entrega en {plural(terms.deliveryDays, 'día hábil', 'días hábiles')} · {terms.deposit ? `anticipo de ${terms.deposit}%` : 'sin anticipo'} · válida {plural(terms.validDays, 'día', 'días')}</small></summary>
            <div className="two">
              {([['revisions', 'Revisiones', 0, 20], ['deliveryDays', 'Días de entrega', 1, 120], ['deposit', 'Anticipo (%)', 0, 100], ['validDays', 'Válida (días)', 1, 120]] as const).map(([k, l, min, max]) => (
                <label key={k}>{l}<input type="number" inputMode="numeric" min={min} max={max} value={terms[k]} onChange={(e) => setTerms({ ...terms, [k]: Math.min(max, Math.max(min, Math.round(Number(e.target.value)) || min)) })} /></label>
              ))}
            </div>
            <label>Nota para la marca (opcional)<textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
          </details>
        </form>

        <section className="cz-total" aria-label="Total de la cotización">
          <ul>{items.map((i) => <li key={i.desc}><span>{i.qty > 1 ? `${i.qty} × ` : ''}{i.desc}</span><b>{money(i.qty * i.price, 'USD', 'es')}</b></li>)}</ul>
          <small>Total</small>
          <strong aria-live="polite">{money(total, 'USD', 'es')}</strong>
          <div className="cz-go">
            {!SALE && <button type="button" className="btn pink" disabled={Boolean(busy)} onClick={() => void run('send')}>{busy === 'send' ? 'Enviando…' : 'Enviar'}</button>}
            <button type="button" className={SALE ? 'btn pink' : 'btn'} disabled={Boolean(busy)} onClick={() => void run('pdf')}>{SALE ? 'Guardar PDF' : 'PDF'}</button>
          </div>
          <div className="cz-alt">
            <button type="button" aria-expanded={sheet} onClick={() => setSheet(!sheet)}>{sheet ? 'Ocultar la hoja' : 'Ver la hoja'}</button>
            <button type="button" disabled={Boolean(busy)} onClick={() => void run('more')}>Más detalles</button>
          </div>
        </section>
      </div>
      <div className={`cz-sheet${sheet ? ' on' : ''}`} aria-hidden={!sheet}><DocPaper doc={doc} biz={biz} brandName="" /></div>
    </div>
  );
}
