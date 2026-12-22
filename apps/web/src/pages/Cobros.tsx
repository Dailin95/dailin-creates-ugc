import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { InvoiceBrand } from '../components/InvoiceBrand';
import { ServiceList } from '../components/ServiceList';
import { PayLink } from '../components/PayLink';
import { addDays, EMPTY_BUSINESS, EMPTY_DATA, flushPayment, fmtDate, loadBusiness, money, nextNumber, readData, STATUS_ES, today, totalOf, type Business, type Doc, type DocData, type Item, type Lang } from '../lib/docs';
import { pay, type PayStatus } from '../lib/pay';
import { addService, loadServices, translateItems, type Service } from '../lib/services';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import './docs.css';
import './emailstudio.css';

const NEW_ITEM: Item = { desc: '', qty: 1, price: 0 };
const NO_CLIENT = { name: '', company: '', email: '', address: '' };

/** Cobros: poner servicio y precio, mandar la factura por correo con link de pago y ver quién pagó. */
export function Cobros() {
  const toast = useToast();
  const [st, setSt] = useState<PayStatus | null>(null);
  const [stErr, setStErr] = useState('');
  const [biz, setBiz] = useState<Business>(EMPTY_BUSINESS);
  const [mine, setMine] = useState<Service[]>([]);
  const [rows, setRows] = useState<Doc[] | null>(null);
  const [items, setItems] = useState<Item[]>([{ ...NEW_ITEM }]);
  const [client, setClient] = useState({ ...NO_CLIENT });
  const [lang, setLang] = useState<Lang>('es');
  const [currency, setCurrency] = useState('USD');
  const [due, setDue] = useState(addDays(today(), 7));
  const [notes, setNotes] = useState('');
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('documents').select('*').eq('kind', 'invoice').order('created_at', { ascending: false });
    if (error) return toast(error.message, 'error');
    setRows(((data ?? []) as Doc[]).map((d) => ({ ...d, data: readData(d.data) })));
  }, [toast]);

  useEffect(() => {
    void load();
    void loadBusiness().then(setBiz);
    loadServices().then(setMine, (e: Error) => toast(e.message, 'error'));
    pay<PayStatus>('status').then(async (s) => {
      setSt(s);
      if (s.connected && (await pay('sync')).paid) await load();
    }).catch((e: Error) => setStErr(e.message));
  }, [load, toast]);

  const form: DocData = { ...EMPTY_DATA, client, items, netDays: Math.max(0, Math.round((Date.parse(due) - Date.parse(today())) / 86_400_000)) || 0, notes };
  const total = totalOf(form);
  const services = [...new Set([...mine.map((s) => s.name), ...(rows ?? []).flatMap((r) => r.data.items.map((i) => i.desc.trim()))].filter(Boolean))];
  const people = new Map((rows ?? []).filter((r) => r.data.client.email).map((r) => [r.data.client.email.toLowerCase(), r.data.client]));
  const item = (i: number, p: Partial<Item>) => setItems(items.map((x, k) => (k === i ? { ...x, ...p } : x)));

  function pick(s: Service) {
    setItems(addService(items, s, lang, currency));
    toast(s.base_rate === null || s.currency !== currency ? `Agregado: ${s.name}. Ponle el precio abajo.` : `Agregado: ${s.name}`);
  }

  /** Guarda la factura una sola vez: si el envío falla, el siguiente intento usa la misma. */
  async function save(): Promise<string> {
    const row = { lang, currency, data: form, total, issued_on: today(), due_on: due || null, updated_at: new Date().toISOString() };
    if (draft) {
      const { error } = await supabase.from('documents').update(row).eq('id', draft);
      if (error) throw new Error(error.message);
      return draft;
    }
    const { data, error } = await supabase.from('documents').insert({ ...row, kind: 'invoice', number: await nextNumber('invoice') }).select('id').single();
    if (error) throw new Error(error.message);
    const id = (data as { id: string }).id;
    setDraft(id);
    return id;
  }

  async function submit(action: 'send' | 'link') {
    if (items.some((i) => !i.desc.trim() || !(i.price > 0) || !(i.qty > 0))) return toast('Pon el nombre y el precio de cada servicio', 'error');
    if (action === 'send' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(client.email.trim())) return toast('Escribe el correo de tu cliente', 'error');
    if (action === 'send' && !window.confirm(`¿Enviar la factura de ${money(total, currency, 'es')} a ${client.email.trim()}?`)) return;
    setBusy(action);
    try {
      await flushPayment(biz.payment);
      const id = await save();
      const r = await pay(action, id);
      toast(r.paid ? 'Esta factura ya está pagada' : action === 'send' ? `Factura enviada a ${r.to}` : 'Link listo para compartir');
      // Los servicios se quedan para cobrarle lo mismo a otra persona.
      setDraft(null);
      setClient({ ...NO_CLIENT });
      setNotes('');
      setOpen(id);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setBusy('');
    await load();
  }

  async function again(d: Doc) {
    if (!window.confirm(`¿Reenviar la factura ${d.number} de ${money(Number(d.total), d.currency, 'es')} a ${d.data.client.email}?`)) return;
    setBusy(d.id);
    try {
      await flushPayment(biz.payment);
      const r = await pay('send', d.id);
      toast(r.paid ? 'Ya está pagada' : `Factura enviada a ${r.to}`);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setBusy('');
    await load();
  }

  async function thanks(d: Doc) {
    if (!window.confirm(`¿Enviar el correo de gracias por la factura ${d.number} a ${d.data.client.email}?`)) return;
    setBusy(d.id);
    try {
      toast(`Gracias enviado a ${(await pay('thanks', d.id)).to}`);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setBusy('');
    await load();
  }

  const sums = (status: string) => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) if (r.status === status) m.set(r.currency, (m.get(r.currency) ?? 0) + Number(r.total));
    return [...m].map(([c, n]) => money(n, c, 'es')).join(' + ') || money(0, 'USD', 'es');
  };
  // Sin Stripe la factura también sale por correo, con las formas de pago en vez del botón.
  const canLink = Boolean(st?.connected && st.charges);
  const canSend = Boolean(st && (!st.connected || st.charges));
  const list = (rows ?? []).filter((r) => r.status !== 'void');

  return (
    <div className="docs cobros">
      <h1 className="h1">Cobros</h1>
      <p className="lead">Toca un servicio para agregarlo. Tu cliente recibe la factura por correo con tu logo.</p>

      {stErr && <p className="card pay-note" role="alert">{stErr}</p>}
      {st && !st.connected && <p className="card pay-note">Ya puedes enviar facturas. Hasta conectar Stripe, llevan tus formas de pago en vez del botón de pagar.</p>}
      {st?.connected && !st.charges && <p className="card pay-note">Stripe todavía no te deja cobrar. Termina de activar tu cuenta en <a href="https://dashboard.stripe.com" target="_blank" rel="noreferrer">Stripe</a>.</p>}
      {st?.connected && <p className="muted">Conectada a Stripe: <b>{st.name}</b>{st.live ? '' : ' · modo prueba: no cobra de verdad y los correos solo te llegan a ti'}{st.hook === false ? ' · los pagos se actualizan al abrir esta pantalla' : ''}</p>}

      <ServiceList services={mine} onChange={setMine} onPick={pick} />

      <form className="card form doc-form" onSubmit={(e) => { e.preventDefault(); void submit('send'); }}>
        <h2>Nuevo cobro</h2>
        {items.map((it, i) => (
          <div key={i} className="doc-item">
            <label className="grow">Servicio<input list="pay-services" value={it.desc} onChange={(e) => item(i, { desc: e.target.value })} placeholder="Ej.: 1 video UGC de 30 s" /></label>
            <label>Cant.<input type="number" min={1} inputMode="numeric" value={it.qty || ''} onChange={(e) => item(i, { qty: Number(e.target.value) })} /></label>
            <label>Precio<input type="number" min={0} step="0.01" inputMode="decimal" value={it.price || ''} onChange={(e) => item(i, { price: Number(e.target.value) })} placeholder="0.00" /></label>
            {items.length > 1 && <button type="button" className="btn ghost small" aria-label="Quitar servicio" onClick={() => setItems(items.filter((_, k) => k !== i))}>✕</button>}
          </div>
        ))}
        <datalist id="pay-services">{services.map((s) => <option key={s} value={s} />)}</datalist>
        <button type="button" className="btn ghost small" onClick={() => setItems([...items, { ...NEW_ITEM }])}>+ Servicio</button>

        <label>Correo del cliente
          <input type="email" list="pay-people" autoCapitalize="none" autoComplete="off" value={client.email} onChange={(e) => {
            const known = people.get(e.target.value.trim().toLowerCase());
            setClient(known ? { ...known } : { ...client, email: e.target.value });
          }} />
        </label>
        <datalist id="pay-people">{[...people.values()].map((p) => <option key={p.email} value={p.email}>{p.company || p.name}</option>)}</datalist>
        <div className="two">
          <label>Nombre<input value={client.name} onChange={(e) => setClient({ ...client, name: e.target.value })} /></label>
          <label>Empresa (opcional)<input value={client.company} onChange={(e) => setClient({ ...client, company: e.target.value })} /></label>
        </div>
        <div className="two">
          <label>Idioma<select value={lang} onChange={(e) => { const l = e.target.value as Lang; setLang(l); setItems(translateItems(items, mine, l)); }}><option value="es">Español</option><option value="en">English</option></select></label>
          <label>Moneda<select value={currency} onChange={(e) => setCurrency(e.target.value)}>{['USD', 'EUR', 'MXN'].map((c) => <option key={c}>{c}</option>)}</select></label>
        </div>
        <label>Fecha límite de pago<input type="date" min={today()} value={due} onChange={(e) => setDue(e.target.value)} /></label>
        <label>Nota para el cliente (opcional)<textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        <InvoiceBrand biz={biz} onChange={(p) => setBiz((b) => ({ ...b, ...p }))} />
        <p className="doc-total">Total: <b>{money(total, currency, 'es')}</b></p>
        <div className="doc-actions">
          <button className="btn pink" disabled={!canSend || Boolean(busy)}>{busy === 'send' ? 'Enviando…' : 'Enviar factura por correo'}</button>
          <button type="button" className="btn ghost" disabled={!canLink || Boolean(busy)} onClick={() => void submit('link')}>{busy === 'link' ? 'Creando…' : 'Solo crear el link'}</button>
        </div>
      </form>

      <Link className="card doc-mails" to="/centro/cobros/correos" style={{ marginTop: 18 }}><b>Editar mis correos</b><span className="muted">Contrato, factura y gracias por el pago: textos, colores, logo y foto</span></Link>

      <h2 className="pay-h">Tus facturas</h2>
      <p className="muted">Por cobrar: <b>{sums('sent')}</b> · Cobrado: <b>{sums('paid')}</b></p>
      {rows !== null && list.length === 0 && <div className="empty">Aquí verás a quién le cobraste y quién ya pagó.</div>}
      <div className="list">
        {list.map((r) => {
          const late = r.status === 'sent' && r.due_on && r.due_on < today();
          const c = r.data.client;
          return (
            <div key={r.id} className="card">
              <div className="doc-row">
                <div>
                  <b>{c.company || c.name || c.email || 'Sin cliente'}</b> <span className={`chip st-${r.status}${late ? ' late' : ''}`}>{late ? 'Vencida' : STATUS_ES[r.status]}</span>
                  <div className="muted">{r.number}{r.data.items[0]?.desc ? ` · ${r.data.items[0].desc}` : ''}</div>
                  <div className="muted">{r.status === 'paid' ? `Pagada el ${fmtDate(r.paid_on, 'es')}${r.thanks_at ? ' · correo de gracias enviado' : ''}` : r.emailed_at ? `Correo enviado el ${new Date(r.emailed_at).toLocaleDateString('es', { day: 'numeric', month: 'long' })}` : 'Sin enviar por correo'}</div>
                </div>
                <b className="doc-amt">{money(Number(r.total), r.currency, 'es')}</b>
              </div>
              <div className="doc-actions">
                <Link className="btn ghost small" to={`/centro/documentos/${r.id}`}>Ver factura</Link>
                {r.status === 'paid' && c.email && <button className="btn ghost small" disabled={Boolean(busy)} onClick={() => void thanks(r)}>{busy === r.id ? 'Enviando…' : r.thanks_at ? 'Reenviar gracias' : 'Enviar gracias'}</button>}
                {r.status === 'sent' && r.stripe_link_url && <button className="btn ghost small" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>Link de pago</button>}
                {r.status === 'sent' && c.email && <button className="btn ghost small" disabled={!canSend || Boolean(busy)} onClick={() => void again(r)}>{busy === r.id ? 'Enviando…' : r.emailed_at ? 'Reenviar' : 'Enviar por correo'}</button>}
              </div>
              {open === r.id && r.status === 'sent' && r.stripe_link_url && <PayLink url={r.stripe_link_url} label={`Factura ${r.number}`} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
