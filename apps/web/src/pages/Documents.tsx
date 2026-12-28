import { SALE } from '../lib/edicion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { InvoiceBrand } from '../components/InvoiceBrand';
import { CTYPE, typeData, type ContractType } from '../lib/contracts';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import {
  addDays, contactFromNotes, EMPTY_BUSINESS, EMPTY_DATA, fmtDate, KIND_ES, KIND_PLURAL, loadBusiness, money, nextNumber, readData, saveBusiness, STATUS_ES, today, totalOf,
  type Business, type DocData, type Kind, type Lang, type Status
} from '../lib/docs';
import './docs.css';

type Row = { id: string; kind: Kind; number: string; status: Status; title: string | null; total: number; currency: string; issued_on: string; due_on: string | null; brand_id: string | null };

/** Crea un documento (desde una oportunidad, campaña u otro documento) y devuelve su id. */
export async function createDoc(kind: Kind, from: { opp?: string | null; camp?: string | null; src?: string | null; ctype?: ContractType; lang?: Lang }): Promise<string> {
  const number = await nextNumber(kind);
  let data: DocData = { ...EMPTY_DATA, client: { ...EMPTY_DATA.client }, items: [{ desc: '', qty: 1, price: 0 }] };
  let lang: Lang = from.lang ?? 'en';
  let currency = 'USD';
  let title: string | null = null;
  let brand_id: string | null = null;
  let opportunity_id: string | null = from.opp ?? null;
  let campaign_id: string | null = from.camp ?? null;

  const brandName = async (id: string | null) => {
    if (!id) return '';
    const { data: b } = await supabase.from('brands').select('name').eq('id', id).maybeSingle();
    return (b as { name: string } | null)?.name ?? '';
  };

  if (from.src) {
    const { data: s } = await supabase.from('documents').select('*').eq('id', from.src).single();
    if (s) {
      // Los días para pagar no se heredan: se cobra el mismo día (el contrato mensual usa los suyos).
      data = { ...readData(s.data), netDays: kind === 'contract' ? CTYPE[from.ctype ?? 'project'].defaults.netDays ?? 0 : 0 };
      lang = s.lang; currency = s.currency; title = s.title; brand_id = s.brand_id; opportunity_id = s.opportunity_id; campaign_id = s.campaign_id;
    }
  } else if (from.opp) {
    const { data: o } = await supabase.from('opportunities').select('title,brand_id,offered_rate,currency,notes').eq('id', from.opp).single();
    if (o) {
      const c = contactFromNotes(o.notes);
      brand_id = o.brand_id;
      currency = o.currency || 'USD';
      title = o.title;
      data.client = { ...data.client, name: c.name, email: c.email, company: await brandName(o.brand_id) };
      data.items = [{ desc: o.title, qty: 1, price: Number(o.offered_rate) || 0 }];
    }
  } else if (from.camp) {
    const [{ data: c }, { data: dl }] = await Promise.all([
      supabase.from('campaigns').select('title,brand_id,fee,currency').eq('id', from.camp).single(),
      supabase.from('deliverables').select('title').eq('campaign_id', from.camp).order('created_at')
    ]);
    if (c) {
      brand_id = c.brand_id;
      currency = c.currency || 'USD';
      title = c.title;
      const parts = ((dl ?? []) as { title: string }[]).map((x) => x.title).filter(Boolean);
      data.client = { ...data.client, company: await brandName(c.brand_id) };
      data.items = [{ desc: parts.length ? parts.join(', ') : c.title, qty: 1, price: Number(c.fee) || 0 }];
    }
  }

  if (kind === 'contract') data = { ...data, ...(from.src || from.opp || from.camp ? { ctype: from.ctype ?? 'project' } : typeData(from.ctype ?? 'project')) };
  else { delete data.ctype; delete data.clauses; }

  const issued = today();
  const due_on = kind === 'quote' ? addDays(issued, data.validDays) : kind === 'invoice' ? addDays(issued, data.netDays) : null;
  const { data: made, error } = await supabase
    .from('documents')
    .insert({ kind, number, lang, currency, title, brand_id, opportunity_id, campaign_id, source_id: from.src ?? null, data, total: totalOf(data), issued_on: issued, due_on })
    .select('id')
    .single();
  if (error || !made) throw new Error(error?.message ?? 'No se pudo crear');
  return (made as { id: string }).id;
}

const TABS: Kind[] = ['quote', 'invoice', 'contract'];

export function Documents() {
  const toast = useToast();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Kind>((params.get('tipo') as Kind) || 'quote');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [brands, setBrands] = useState<Map<string, string>>(new Map());
  const [biz, setBiz] = useState<Business>(EMPTY_BUSINESS);
  const [showBiz, setShowBiz] = useState(false);
  const started = useRef(false);

  const load = useCallback(async () => {
    const [d, b] = await Promise.all([
      supabase.from('documents').select('id,kind,number,status,title,total,currency,issued_on,due_on,brand_id').order('created_at', { ascending: false }),
      supabase.from('brands').select('id,name')
    ]);
    setRows((d.data ?? []) as Row[]);
    setBrands(new Map(((b.data ?? []) as { id: string; name: string }[]).map((x) => [x.id, x.name])));
  }, []);

  useEffect(() => {
    void load();
    void loadBusiness().then((b) => {
      setBiz(b);
      if (!b.legalName && !b.payment) setShowBiz(true);
    });
  }, [load]);

  // /centro/documentos?nuevo=quote&opp=… crea el documento y abre el editor.
  useEffect(() => {
    const kind = params.get('nuevo') as Kind | null;
    if (!kind || started.current || !TABS.includes(kind)) return;
    started.current = true;
    createDoc(kind, { opp: params.get('opp'), camp: params.get('camp'), src: params.get('src') })
      .then((id) => nav(`/centro/documentos/${id}`, { replace: true }))
      .catch((e: Error) => { toast(e.message, 'error'); setParams({}); });
  }, [params, nav, toast, setParams]);

  async function create(kind: Kind) {
    try {
      nav(`/centro/documentos/${await createDoc(kind, {})}`);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }

  async function saveBiz() {
    const err = await saveBusiness(biz);
    if (err) toast(err, 'error');
    else { toast('Datos guardados'); setShowBiz(false); }
  }

  const list = (rows ?? []).filter((r) => r.kind === tab);
  const overdue = (r: Row) => r.kind === 'invoice' && r.status === 'sent' && r.due_on && r.due_on < today();
  const set = (k: keyof Business) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setBiz({ ...biz, [k]: e.target.value });

  return (
    <div className="docs">
      <h1 className="h1">Documentos</h1>
      <p className="lead">Cotizaciones, facturas y contratos listos para PDF, en inglés o español. Todo nace como borrador: tú lo apruebas antes de enviarlo.</p>

      <div className="bk-bar">
        <div className="bk-seg" role="tablist">
          {TABS.map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{KIND_PLURAL[k]}</button>
          ))}
        </div>
        {!SALE && tab === 'contract'
          ? <Link className="btn pink small" to="/centro/contratos">Ver contratos y plantillas</Link>
          : tab === 'quote' ? <Link className="btn pink small" to="/centro/cotizar">+ Cotización</Link>
          : <button className="btn pink small" onClick={() => void create(tab)}>+ {KIND_ES[tab]}</button>}
      </div>

      {rows !== null && list.length === 0 && (
        <div className="empty">
          No hay {KIND_PLURAL[tab].toLowerCase()} todavía. Crea una aquí o desde {tab === 'quote' ? 'una oportunidad (botón «Cotizar»)' : 'una campaña (botón «Factura» o «Contrato»)'}.
        </div>
      )}
      <div className="list">
        {list.map((r) => (
          <Link key={r.id} to={`/centro/documentos/${r.id}`} className="card doc-row">
            <div>
              <b>{r.number}</b> <span className={`chip st-${r.status}${overdue(r) ? ' late' : ''}`}>{overdue(r) ? 'Vencida' : STATUS_ES[r.status]}</span>
              <div className="muted">{[r.brand_id ? brands.get(r.brand_id) : null, r.title].filter(Boolean).join(' · ') || 'Sin título'}</div>
              <div className="muted">{fmtDate(r.issued_on, 'es')}{r.due_on && r.kind !== 'contract' ? ` · ${r.kind === 'quote' ? 'válida hasta' : 'vence'} ${fmtDate(r.due_on, 'es')}` : ''}</div>
            </div>
            <b className="doc-amt">{money(Number(r.total), r.currency, 'es')}</b>
          </Link>
        ))}
      </div>

      <div className="card form" style={{ marginTop: 24 }}>
        <h2 style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          Mis datos en los documentos
          <button type="button" className="btn ghost small" onClick={() => setShowBiz((s) => !s)}>{showBiz ? 'Cerrar' : 'Editar'}</button>
        </h2>
        {!showBiz && <p className="muted">{biz.legalName || 'Sin nombre legal'} · {biz.email || 'sin correo'}{biz.payment ? ' · formas de pago listas' : ' · faltan formas de pago'}</p>}
        {showBiz && (
          <>
            <p className="muted">Salen en tus cotizaciones, facturas y contratos. Solo tú los ves aquí.</p>
            <InvoiceBrand biz={biz} payment={false} onChange={(p) => setBiz((b) => ({ ...b, ...p }))} />
            <label>Nombre legal (persona o empresa)<input value={biz.legalName} onChange={set('legalName')} /></label>
            <label>Correo para marcas<input type="email" value={biz.email} onChange={set('email')} /></label>
            <label>Teléfono (opcional)<input value={biz.phone} onChange={set('phone')} inputMode="tel" /></label>
            <label>Dirección (opcional)<textarea rows={2} value={biz.address} onChange={set('address')} /></label>
            <label>Sitio web<input value={biz.website} onChange={set('website')} /></label>
            <label>Formas de pago (sale en las facturas)<textarea rows={3} value={biz.payment} onChange={set('payment')} placeholder={'PayPal: …\nZelle: …'} /></label>
            <button type="button" className="btn pink" onClick={() => void saveBiz()}>Guardar mis datos</button>
          </>
        )}
      </div>
    </div>
  );
}
