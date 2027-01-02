import { useCallback, useEffect, useState } from 'react';
import { CobrosBoard } from '../components/CobrosBoard';
import { InvoiceBrand } from '../components/InvoiceBrand';
import { ServiceList } from '../components/ServiceList';
import { EMPTY_BUSINESS, EMPTY_DATA, flushPayment, loadBusiness, money, nextNumber, readData, today, totalOf, type Business, type Doc, type DocData, type Item, type Lang } from '../lib/docs';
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
  const [due, setDue] = useState(today());
  const [notes, setNotes] = useState('');
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [making, setMaking] = useState(false);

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
      setSel(id);
      setMaking(false);
      window.scrollTo({ top: 0 });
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

  // Sin Stripe la factura también sale por correo, con las formas de pago en vez del botón.
  const canLink = Boolean(st?.connected && st.charges);
  const canSend = Boolean(st && (!st.connected || st.charges));
  const list = (rows ?? []).filter((r) => r.status !== 'void');

  return (
    <div className="docs cobros">
      {stErr && <p className="card pay-note" role="alert">{stErr}</p>}
      {st && !st.connected && <p className="card pay-note">Ya puedes enviar facturas. Hasta conectar Stripe, llevan tus formas de pago en vez del botón de pagar.</p>}
      {st?.connected && !st.charges && <p className="card pay-note">Stripe todavía no te deja cobrar. Termina de activar tu cuenta en <a href="https://dashboard.stripe.com" target="_blank" rel="noreferrer">Stripe</a>.</p>}

      {!making && <CobrosBoard rows={rows && list} busy={busy} canSend={canSend} sel={sel} onSel={setSel} onNew={() => { setMaking(true); window.scrollTo({ top: 0 }); }} onSend={(d) => void again(d)} onThanks={(d) => void thanks(d)} />}

      {making && <>
      <button type="button" className="btn ghost small" onClick={() => setMaking(false)}>‹ Tus facturas</button>
      <h1 className="h1" style={{ marginTop: 14 }}>Nuevo cobro</h1>
      <p className="lead">Toca un servicio para agregarlo. Tu cliente recibe la factura por correo con tu logo.</p>
      <ServiceList services={mine} onChange={setMine} onPick={pick} />

      <form className="card form doc-form" onSubmit={(e) => { e.preventDefault(); void submit('send'); }}>
        <h2>La factura</h2>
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
      </>}

      {st?.connected && <p className="muted cb-stripe">Conectada a Stripe: <b>{st.name}</b>{st.live ? '' : ' · modo prueba: no cobra de verdad y los correos solo te llegan a ti'}{st.hook === false ? ' · los pagos se actualizan al abrir esta pantalla' : ''}</p>}
    </div>
  );
}
