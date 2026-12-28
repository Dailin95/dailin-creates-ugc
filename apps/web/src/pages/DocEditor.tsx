import { SALE } from '../lib/edicion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { addService, loadServices, translateItems, type Service } from '../lib/services';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { ClauseEditor } from '../components/ClauseEditor';
import { ContractPaper, printPaper } from '../components/ContractPaper';
import { DocPaper } from '../components/DocPaper';
import { InvoiceBrand } from '../components/InvoiceBrand';
import { PayLink } from '../components/PayLink';
import { buildSnapshot, clausesFor, contractUrl, CTYPE_SHORT, CTYPES, loadTemplates, typeData, typeOf, type ContractTemplates, type ContractType } from '../lib/contracts';
import { pay, type PayStatus } from '../lib/pay';
import { createDoc } from './Documents';
import {
  addDays, EMPTY_BUSINESS, FLOW, flushPayment, KIND_ES, loadBusiness, money, readData, STATUS_ES, today, totalOf, USAGE,
  type Business, type Doc, type DocData, type Item, type Status, type Usage
} from '../lib/docs';
import './docs.css';

const CUR = ['USD', 'EUR', 'MXN'];

export function DocEditor() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [doc, setDoc] = useState<Doc | null>(null);
  const [biz, setBiz] = useState<Business>(EMPTY_BUSINESS);
  const [brands, setBrands] = useState<{ id: string; name: string }[]>([]);
  const [saving, setSaving] = useState<'idle' | 'dirty' | 'saving' | 'saved'>('idle');
  const [mine, setMine] = useState<Service[]>([]);
  const [tpl, setTpl] = useState<ContractTemplates>({});
  const [stripe, setStripe] = useState(false);
  const [charging, setCharging] = useState(false);
  const timer = useRef<number | null>(null);
  const latest = useRef<Doc | null>(null);

  useEffect(() => {
    void (async () => {
      const [d, b, br] = await Promise.all([
        supabase.from('documents').select('*').eq('id', id).maybeSingle(),
        loadBusiness(),
        supabase.from('brands').select('id,name').order('name')
      ]);
      if (!d.data) { toast('No se encontró el documento', 'error'); nav('/centro/documentos'); return; }
      const loaded = { ...(d.data as Doc), data: readData((d.data as Doc).data) };
      latest.current = loaded;
      setDoc(loaded);
      setBiz(b);
      if (!SALE && loaded.kind === 'invoice') pay<PayStatus>('status').then((s) => setStripe(s.connected), () => undefined);
      if (loaded.kind === 'contract') loadTemplates().then(setTpl, (e: Error) => toast(e.message, 'error'));
      loadServices().then(setMine, () => undefined);
      setBrands((br.data ?? []) as { id: string; name: string }[]);
    })();
  }, [id, nav, toast]);

  const persist = useCallback(async () => {
    const d = latest.current;
    if (!d) return;
    setSaving('saving');
    const { error } = await supabase
      .from('documents')
      .update({ lang: d.lang, title: d.title, brand_id: d.brand_id, currency: d.currency, data: d.data, total: totalOf(d.data), issued_on: d.issued_on, due_on: d.due_on, updated_at: new Date().toISOString() })
      .eq('id', d.id);
    if (error) { toast(error.message, 'error'); setSaving('dirty'); }
    else setSaving('saved');
  }, [toast]);

  // Autoguardado: medio segundo después del último cambio.
  function update(patch: Partial<Doc>) {
    setDoc((cur) => {
      if (!cur) return cur;
      const next = { ...cur, ...patch };
      latest.current = next;
      return next;
    });
    setSaving('dirty');
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void persist(), 600);
  }
  const data = (p: Partial<DocData>) => doc && update({ data: { ...doc.data, ...p } });
  const client = (k: keyof DocData['client'], v: string) => doc && data({ client: { ...doc.data.client, [k]: v } });
  const item = (i: number, p: Partial<Item>) => doc && data({ items: doc.data.items.map((x, k) => (k === i ? { ...x, ...p } : x)) });

  useEffect(() => () => { if (timer.current) { window.clearTimeout(timer.current); void persist(); } }, [persist]);

  /** Vuelve a leer la factura después de que el servidor la cambió. */
  async function reload() {
    const { data: r } = await supabase.from('documents').select('*').eq('id', id).maybeSingle();
    if (!r) return;
    const next = { ...(r as Doc), data: readData((r as Doc).data) };
    latest.current = next;
    setDoc(next);
  }

  /** Apaga el link de pago antes de anular, borrar o cerrar la factura. false = no seguir. */
  async function closeLink(): Promise<boolean> {
    if (!latest.current?.stripe_link_id) return true;
    try {
      if ((await pay('cancel', latest.current.id)).paid) {
        toast('Tu cliente ya la pagó. Quedó marcada como pagada.');
        await reload();
        return false;
      }
      return true;
    } catch (e) {
      toast((e as Error).message, 'error');
      return false;
    }
  }

  async function charge() {
    if (!doc || !window.confirm(`¿Enviar la factura de ${money(totalOf(doc.data), doc.currency, 'es')} a ${doc.data.client.email || '(falta el correo)'}?`)) return;
    setCharging(true);
    if (timer.current) { window.clearTimeout(timer.current); timer.current = null; await persist(); }
    try {
      await flushPayment(biz.payment);
      const r = await pay('send', doc.id);
      toast(r.paid ? 'Esta factura ya está pagada' : `Factura enviada a ${r.to}`);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    await reload();
    setCharging(false);
  }

  async function sendQuote() {
    if (!doc || !window.confirm(`¿Enviar la cotización de ${money(totalOf(doc.data), doc.currency, 'es')} a ${doc.data.client.email || '(falta el correo)'}?`)) return;
    setCharging(true);
    if (timer.current) { window.clearTimeout(timer.current); timer.current = null; await persist(); }
    try {
      toast(`Cotización enviada a ${(await pay('quote-send', doc.id)).to}`);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    await reload();
    setCharging(false);
  }

  async function sendContract(action: 'contract-send' | 'contract-link') {
    if (!doc) return;
    if (!window.confirm(action === 'contract-send' ? `¿Enviar el contrato a ${doc.data.client.email || '(falta el correo)'}? Al enviarlo, firmas tú.` : '¿Crear el link para firmar? Al crearlo, firmas tú.')) return;
    setCharging(true);
    if (timer.current) { window.clearTimeout(timer.current); timer.current = null; await persist(); }
    try {
      const r = await pay(action, doc.id);
      toast(action === 'contract-send' ? `Contrato enviado a ${r.to}` : 'Link listo para compartir');
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    await reload();
    setCharging(false);
  }

  async function setStatus(status: Status) {
    if (!doc) return;
    if (timer.current) { window.clearTimeout(timer.current); await persist(); }
    if (doc.kind === 'invoice' && status !== 'sent' && !(await closeLink())) return;
    const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString(), ...(doc.kind === 'invoice' && status !== 'sent' ? { stripe_link_id: null, stripe_link_url: null } : {}) };
    // Factura enviada → queda como ingreso pendiente; pagada → ingreso pagado.
    if (doc.kind === 'invoice' && (status === 'sent' || status === 'paid')) {
      const tx = { kind: 'income', amount: totalOf(doc.data), currency: doc.currency, description: `Factura ${doc.number}${doc.title ? ' · ' + doc.title : ''}`, brand_id: doc.brand_id, campaign_id: doc.campaign_id, status: status === 'paid' ? 'paid' : 'pending', occurred_on: status === 'paid' ? today() : doc.issued_on, category: 'UGC' };
      if (doc.transaction_id) {
        const { error } = await supabase.from('transactions').update(tx).eq('id', doc.transaction_id);
        if (error) return toast(error.message, 'error');
      } else {
        const { data: t, error } = await supabase.from('transactions').insert(tx).select('id').single();
        if (error) return toast(error.message, 'error');
        patch.transaction_id = (t as { id: string }).id;
      }
      if (status === 'paid') patch.paid_on = today();
    }
    if (doc.kind === 'invoice' && status === 'void' && doc.transaction_id) await supabase.from('transactions').delete().eq('id', doc.transaction_id).then(() => (patch.transaction_id = null));
    if (doc.kind === 'quote' && status === 'accepted' && doc.opportunity_id) await supabase.from('opportunities').update({ status: 'accepted' }).eq('id', doc.opportunity_id);
    const { error } = await supabase.from('documents').update(patch).eq('id', doc.id);
    if (error) return toast(error.message, 'error');
    const next = { ...doc, ...patch } as Doc;
    latest.current = next;
    setDoc(next);
    toast(STATUS_ES[status]);
  }

  async function derive(kind: 'invoice' | 'contract') {
    if (!doc) return;
    try {
      nav(`/centro/documentos/${await createDoc(kind, { src: doc.id })}`);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }

  async function remove() {
    if (!doc || !window.confirm(`¿Borrar ${KIND_ES[doc.kind].toLowerCase()} ${doc.number}? No se puede deshacer.`)) return;
    if (!(await closeLink())) return;
    if (timer.current) window.clearTimeout(timer.current);
    latest.current = null;
    const { error } = await supabase.from('documents').delete().eq('id', doc.id);
    if (error) return toast(error.message, 'error');
    nav(`/centro/documentos?tipo=${doc.kind}`);
  }

  if (!doc) return <p className="lead">Cargando…</p>;
  const d = doc.data;
  const isContract = doc.kind === 'contract';
  const ctype = typeOf(d);
  const locked = isContract && doc.status === 'signed';
  const clauses = isContract ? clausesFor(doc, tpl) : [];
  const brandName = brands.find((b) => b.id === doc.brand_id)?.name ?? '';
  const flow = FLOW[doc.kind];
  const nextStep: Partial<Record<Status, { to: Status; label: string }>> = {
    draft: { to: 'approved', label: 'Aprobar (lo revisé)' },
    approved: { to: 'sent', label: 'Marcar como enviada' },
    sent: doc.kind === 'quote' ? { to: 'accepted', label: 'La marca aceptó' } : doc.kind === 'invoice' ? { to: 'paid', label: 'Marcar como pagada' } : { to: 'signed', label: 'Marcar como firmado' }
  };
  const step = nextStep[doc.status];

  return (
    <div className="docs">
      <p><Link to={`/centro/documentos?tipo=${doc.kind}`} className="muted">← Documentos</Link></p>
      <h1 className="h1">{KIND_ES[doc.kind]} {doc.number}</h1>
      <p className="muted" role="status">
        {STATUS_ES[doc.status]} · {saving === 'saving' ? 'Guardando…' : saving === 'dirty' ? 'Cambios sin guardar…' : saving === 'saved' ? 'Guardado' : 'Todo guardado'}
      </p>

      <div className="doc-actions">
        <button className="btn dark" onClick={printPaper}>Guardar PDF</button>
        {!SALE && isContract && !locked && doc.status !== 'void' && (
          <>
            <button className="btn pink" disabled={charging} onClick={() => void sendContract('contract-send')}>{charging ? 'Enviando…' : doc.emailed_at ? 'Reenviar contrato' : 'Enviar contrato por correo'}</button>
            <button className="btn ghost small" disabled={charging} onClick={() => void sendContract('contract-link')}>{doc.share_token ? 'Actualizar link' : 'Crear link para firmar'}</button>
          </>
        )}
        {!SALE && doc.kind === 'invoice' && doc.status !== 'paid' && doc.status !== 'void' && <button className="btn pink" disabled={charging} onClick={() => void charge()}>{charging ? 'Enviando…' : `${doc.emailed_at ? 'Reenviar' : 'Enviar'} factura por correo`}</button>}
        {!SALE && doc.kind === 'quote' && ['draft', 'approved', 'sent'].includes(doc.status) && <button className="btn pink" disabled={charging} onClick={() => void sendQuote()}>{charging ? 'Enviando…' : `${doc.emailed_at ? 'Reenviar' : 'Enviar'} cotización por correo`}</button>}
        {step && <button className="btn ghost small" onClick={() => void setStatus(step.to)}>{step.label}</button>}
        {doc.kind === 'quote' && doc.status === 'sent' && <button className="btn ghost small" onClick={() => void setStatus('declined')}>La marca rechazó</button>}
        {doc.kind === 'quote' && (doc.status === 'accepted' || doc.status === 'approved' || doc.status === 'sent') && (
          <>
            <button className="btn ghost small" onClick={() => void derive('contract')}>Crear contrato</button>
            <button className="btn ghost small" onClick={() => void derive('invoice')}>Crear factura</button>
          </>
        )}
        {doc.status !== 'draft' && !doc.signature && <button className="btn ghost small" onClick={() => void setStatus('draft')}>Volver a borrador</button>}
        {doc.kind === 'invoice' && doc.status !== 'void' && doc.status !== 'paid' && doc.status !== 'draft' && <button className="btn ghost small" onClick={() => void setStatus('void')}>Anular</button>}
        <button className="btn ghost small" onClick={() => void remove()}>Borrar</button>
      </div>
      {doc.kind === 'invoice' && doc.status === 'sent' && doc.stripe_link_url && <PayLink url={doc.stripe_link_url} label={`Factura ${doc.number}`} />}
      {!SALE && doc.kind === 'invoice' && !stripe && doc.status !== 'paid' && doc.status !== 'void' && <p className="muted">Sin Stripe conectado, el correo lleva tus formas de pago en vez del botón de pagar.</p>}
      {SALE && <p className="muted">Guarda el PDF y mándalo desde tu correo. Aquí llevas en qué va.</p>}
      <ol className="doc-flow" aria-label="Etapas">
        {flow.map((s) => <li key={s} className={s === doc.status ? 'on' : ''}>{STATUS_ES[s]}</li>)}
      </ol>
      {isContract && doc.share_token && (doc.status === 'sent' || locked) && <PayLink url={contractUrl(doc.share_token)} label={`Contrato ${doc.number}`} />}
      {!SALE && isContract && doc.status === 'sent' && <p className="muted">Tu cliente ve la versión que enviaste. Si cambias algo, reenvíalo o actualiza el link.</p>}
      {locked && doc.signature && <p className="card pay-note">Firmado por <b>{doc.signature.name}</b> el {new Date(doc.signature.at).toLocaleString('es', { dateStyle: 'long', timeStyle: 'short' })}. Ya no se puede cambiar.</p>}
      {isContract && !locked && <p className="muted">Es una plantilla base, no asesoría legal. Léela completa antes de enviarla.</p>}

      <div className="doc-grid">
        <form className="card form doc-form" onSubmit={(e) => e.preventDefault()}>
          <fieldset className="doc-lock" disabled={locked}>
          {isContract && (
            <label>Tipo de contrato
              <select value={ctype} onChange={(e) => { if (!d.clauses || window.confirm('Se usarán las cláusulas del otro tipo. Se pierden los cambios que hiciste en estas. ¿Seguir?')) data({ ...typeData(e.target.value as ContractType), clauses: undefined }); }}>
                {CTYPES.map((t) => <option key={t} value={t}>{CTYPE_SHORT[t]}</option>)}
              </select>
            </label>
          )}
          <div className="two">
            <label>Idioma del documento
              <select value={doc.lang} onChange={(e) => { const l = e.target.value as Doc['lang']; if (d.clauses && !window.confirm('Al cambiar de idioma vuelven las cláusulas de la plantilla. Se pierden los cambios que hiciste en estas. ¿Seguir?')) return; update({ lang: l, data: { ...d, clauses: undefined, items: translateItems(d.items, mine, l) } }); }}>
                <option value="en">English</option><option value="es">Español</option>
              </select>
            </label>
            <label>Moneda
              <select value={doc.currency} onChange={(e) => update({ currency: e.target.value })}>{CUR.map((c) => <option key={c}>{c}</option>)}</select>
            </label>
          </div>
          <label>Título (opcional)<input value={doc.title ?? ''} onChange={(e) => update({ title: e.target.value || null })} /></label>
          <label>Marca
            <select value={doc.brand_id ?? ''} onChange={(e) => { const b = brands.find((x) => x.id === e.target.value); update({ brand_id: e.target.value || null, data: { ...d, client: { ...d.client, company: b?.name ?? d.client.company } } }); }}>
              <option value="">— Sin marca —</option>
              {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
          <div className="two">
            <label>Empresa del cliente<input value={d.client.company} onChange={(e) => client('company', e.target.value)} /></label>
            <label>Persona de contacto<input value={d.client.name} onChange={(e) => client('name', e.target.value)} /></label>
          </div>
          <label>Correo del cliente<input type="email" value={d.client.email} onChange={(e) => client('email', e.target.value)} /></label>
          <label>Dirección del cliente (opcional)<textarea rows={2} value={d.client.address} onChange={(e) => client('address', e.target.value)} /></label>

          <h3>{doc.kind === 'contract' ? 'Entregables y pago' : 'Conceptos'}</h3>
          {d.items.map((it, i) => (
            <div key={i} className="doc-item">
              <label className="grow">Descripción<input value={it.desc} onChange={(e) => item(i, { desc: e.target.value })} placeholder="Ej.: 1 video UGC de 30 s con gancho y subtítulos" /></label>
              <label>Cant.<input type="number" min={0} inputMode="decimal" value={it.qty} onChange={(e) => item(i, { qty: Number(e.target.value) })} /></label>
              <label>Precio<input type="number" min={0} step="0.01" inputMode="decimal" value={it.price} onChange={(e) => item(i, { price: Number(e.target.value) })} /></label>
              {d.items.length > 1 && <button type="button" className="btn ghost small" aria-label="Quitar concepto" onClick={() => data({ items: d.items.filter((_, k) => k !== i) })}>✕</button>}
            </div>
          ))}
          <button type="button" className="btn ghost small" onClick={() => data({ items: [...d.items, { desc: '', qty: 1, price: 0 }] })}>+ Concepto</button>
          {mine.length > 0 && (
            <label>Agregar de mis servicios
              <select value="" onChange={(e) => { const s = mine.find((x) => x.id === e.target.value); if (s) data({ items: addService(d.items, s, doc.lang, doc.currency) }); }}>
                <option value="">— elegir —</option>
                {mine.map((s) => <option key={s.id} value={s.id}>{s.name}{s.base_rate === null ? '' : ` · ${money(s.base_rate, s.currency, 'es')}`}</option>)}
              </select>
            </label>
          )}
          <p className="doc-total">Total: <b>{money(totalOf(d), doc.currency, 'es')}</b></p>

          {ctype === 'gift' && isContract && <label>Producto que recibes<input value={d.product ?? ''} onChange={(e) => data({ product: e.target.value })} /></label>}
          {ctype === 'monthly' && isContract && <label>Meses que dura<input type="number" min={1} inputMode="numeric" value={d.months || ''} onChange={(e) => data({ months: Number(e.target.value) })} /></label>}
          <label>Derechos de uso
            <select value={d.usage} onChange={(e) => data({ usage: e.target.value as Usage })}>
              {(Object.keys(USAGE) as Usage[]).map((u) => <option key={u} value={u}>{USAGE[u].es}</option>)}
            </select>
          </label>

          {doc.kind !== 'invoice' && (
            <div className="two">
              <label>Revisiones incluidas<input type="number" min={0} value={d.revisions} onChange={(e) => data({ revisions: Number(e.target.value) })} /></label>
              <label>Días hábiles de entrega<input type="number" min={1} value={d.deliveryDays} onChange={(e) => data({ deliveryDays: Number(e.target.value) })} /></label>
            </div>
          )}
          {doc.kind !== 'invoice' && (
            <div className="two">
              <label>Anticipo (%)<input type="number" min={0} max={100} value={d.deposit} onChange={(e) => data({ deposit: Number(e.target.value) })} /></label>
              <label className="check"><input type="checkbox" checked={d.rawFootage} onChange={(e) => data({ rawFootage: e.target.checked })} /> Incluye material en bruto</label>
            </div>
          )}
          {doc.kind === 'quote' && (
            <label>Válida por (días)<input type="number" min={1} value={d.validDays} onChange={(e) => { const n = Number(e.target.value); update({ data: { ...d, validDays: n }, due_on: addDays(doc.issued_on, n) }); }} /></label>
          )}
          {doc.kind !== 'quote' && (
            <label>{doc.kind === 'invoice' ? 'Días para pagar (0 = al recibirla)' : ctype === 'monthly' ? 'Días para pagar al empezar cada mes' : 'Días para pagar después de la entrega (0 = el mismo día)'}<input type="number" min={0} value={d.netDays} onChange={(e) => { const n = Number(e.target.value); update({ data: { ...d, netDays: n }, ...(doc.kind === 'invoice' ? { due_on: addDays(doc.issued_on, n) } : {}) }); }} /></label>
          )}
          {doc.kind === 'invoice' && <label>Impuesto (%)<input type="number" min={0} step="0.01" value={d.tax} onChange={(e) => data({ tax: Number(e.target.value) })} /></label>}
          {doc.kind === 'contract' && (
            <>
              <label>Exclusividad (vacío = sin exclusividad)<textarea rows={2} value={d.exclusivity} onChange={(e) => data({ exclusivity: e.target.value })} /></label>
              <div className="two">
                <label>Cargo por cancelación (%)<input type="number" min={0} max={100} value={d.killFee} onChange={(e) => data({ killFee: Number(e.target.value) })} /></label>
                <label>Leyes del estado de (opcional)<input value={d.law} onChange={(e) => data({ law: e.target.value })} placeholder="Florida" /></label>
              </div>
            </>
          )}
          <div className="two">
            <label>Fecha<input type="date" value={doc.issued_on} onChange={(e) => update({ issued_on: e.target.value })} /></label>
            {doc.kind !== 'contract' && <label>{doc.kind === 'quote' ? 'Válida hasta' : 'Vence'}<input type="date" value={doc.due_on ?? ''} onChange={(e) => update({ due_on: e.target.value || null })} /></label>}
          </div>
          <label>{doc.kind === 'contract' ? 'Notas o cláusulas extra' : 'Notas'}<textarea rows={3} value={d.notes} onChange={(e) => data({ notes: e.target.value })} /></label>
          <InvoiceBrand biz={biz} payment={doc.kind === 'invoice'} onChange={(p) => setBiz((b) => ({ ...b, ...p }))} />
          </fieldset>
          {isContract && !locked && (
            <details className="clauses-box">
              <summary>Editar las cláusulas de este contrato</summary>
              <ClauseEditor clauses={clauses} onChange={(c) => data({ clauses: c })} />
              {d.clauses && <button type="button" className="btn ghost small" onClick={() => window.confirm('¿Volver a las cláusulas de la plantilla?') && data({ clauses: undefined })}>Volver a la plantilla</button>}
            </details>
          )}
          {!biz.legalName && <p className="muted">Tip: pon tu nombre legal y tu correo en Documentos → «Mis datos en los documentos».</p>}
        </form>

        <div className="doc-preview">
          {isContract ? <ContractPaper c={locked && doc.snapshot ? doc.snapshot : buildSnapshot(doc, biz, clauses)} signed={doc.signature} /> : <DocPaper doc={doc} biz={biz} brandName={brandName} />}
        </div>
      </div>
    </div>
  );
}
