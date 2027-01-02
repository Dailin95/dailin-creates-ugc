import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { ART } from '../lib/cardlist';
import { SHOP, cardLink, missingArt, shopCall, uploadArt, type CardOrder, type ShopState } from '../lib/cardart';
import { useToast } from '../lib/toast';
import { TarjetasCorreos } from './TarjetasCorreos';
import './plannergente.css';
import './tarjetas.css';

const cash = (c: number, cur = 'USD') => new Intl.NumberFormat('es-US', { style: 'currency', currency: cur }).format(c / 100);
const day = (v: string) => new Date(v).toLocaleDateString('es', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Card Studio por dentro: precio, abrir o cerrar la venta, tus diseños originales y los pedidos. */
export function Tarjetas() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = params.get('t') === 'correos' ? 'correos' : 'tienda';
  const [shop, setShop] = useState<{ price_cents: number; is_open: boolean } | null>(null);
  const [orders, setOrders] = useState<CardOrder[]>([]);
  const [missing, setMissing] = useState<number | null>(null);
  const [st, setSt] = useState<ShopState | null>(null);
  const [price, setPrice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [sure, setSure] = useState('');

  const load = useCallback(async () => {
    try {
      const [s, o, m] = await Promise.all([
        supabase.from('card_shop').select('price_cents,is_open').maybeSingle(),
        supabase.from('card_orders').select('id,token,status,title,email,amount_cents,currency,is_free,paid_at,emailed_at,created_at,news,steps').neq('status', 'pending').order('created_at', { ascending: false }).limit(200),
        missingArt()
      ]);
      if (s.error || o.error) throw new Error();
      const row = (s.data as { price_cents: number; is_open: boolean } | null) ?? { price_cents: 799, is_open: false };
      setShop(row);
      setPrice((row.price_cents / 100).toFixed(2));
      setOrders((o.data ?? []) as CardOrder[]);
      setMissing(m.length);
      setError('');
    } catch {
      setError('No pude cargar Card Studio. Revisa tu internet y toca «Actualizar» arriba.');
    }
  }, []);
  useEffect(() => void load(), [load]);
  useEffect(() => { shopCall<ShopState>('status').then(setSt).catch(() => setSt({ connected: false })); }, []);

  async function save(p: Partial<{ price_cents: number; is_open: boolean }>, ok: string) {
    setBusy('shop');
    const { data } = await supabase.auth.getSession();
    const next = { price_cents: 799, is_open: false, ...shop, ...p };
    const { error: e } = await supabase.from('card_shop').upsert({ owner_id: data.session?.user.id, price_cents: next.price_cents, is_open: next.is_open, updated_at: new Date().toISOString() });
    setBusy('');
    if (e) return toast('No se pudo guardar. Prueba otra vez.', 'error');
    setShop(next);
    toast(ok);
  }
  function savePrice() {
    const c = Math.round(Number(price.replace(',', '.')) * 100);
    if (!Number.isFinite(c) || c < 100 || c > 99_900) return toast('Escribe un precio entre $1 y $999.', 'error');
    void save({ price_cents: c }, `Precio guardado: ${cash(c)} por tarjeta.`);
  }
  async function upload(files: File[]) {
    if (!files.length) return;
    setError('');
    setBusy('Leyendo…');
    try {
      const n = await uploadArt(files, (i, of) => setBusy(`Subiendo ${i} de ${of}…`));
      toast(`${n} diseños guardados en tu cuenta.`);
      setMissing((await missingArt()).length);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy('');
  }
  async function act(o: CardOrder, action: 'resend' | 'off' | 'on' | 'erase', ok: string) {
    setBusy(o.id);
    try {
      const r = await shopCall(action, o.id);
      toast(r.to ? `${ok} ${r.to}` : ok);
      setSure('');
      await load();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setBusy('');
  }
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast('Enlace copiado.');
    } catch {
      toast('No se pudo copiar. Mantén presionado el enlace para copiarlo.', 'error');
    }
  }

  const can = missing === 0 && st?.connected === true && st.charges !== false && st.hook !== false;
  const why = missing ? 'Primero sube tus diseños originales.' : st === null ? 'Revisando Stripe…' : !st.connected ? 'No pude conectar con Stripe.' : st.charges === false ? 'Stripe todavía no te deja cobrar.' : st.hook === false ? 'Falta conectar los avisos de pago de Stripe. Toca «Actualizar».' : '';
  const sold = orders.filter((o) => !o.is_free);
  return (
    <div className="tj">
      <h1 className="h1">Card Studio</h1>
      <p className="lead">Tu tienda de tarjetas personalizadas de Pop &amp; Peel. Tus clientas hacen la suya, pagan y reciben su enlace.</p>
      {error && <div className="error" role="alert">{error}</div>}
      {!shop && !error && <div className="skeleton" />}
      <div className="vi-seg pg-tabs" role="group" aria-label="Partes">
        {([['tienda', 'Tienda y pedidos'], ['correos', 'Correos']] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setParams(k === 'tienda' ? {} : { t: k }, { replace: true })}>{l}</button>)}
      </div>
      {shop && tab === 'correos' && <TarjetasCorreos orders={orders} open={shop.is_open} price={shop.price_cents} />}
      {shop && tab === 'tienda' && (
        <section className="card tj-card">
          <div className="tj-top">
            <h2>{shop.is_open ? 'La venta está abierta' : 'La venta está cerrada'}</h2>
            <button type="button" className={`btn ${shop.is_open ? 'ghost' : 'dark'}`} disabled={busy === 'shop' || (!shop.is_open && !can)} onClick={() => void save({ is_open: !shop.is_open }, shop.is_open ? 'Venta cerrada. Nadie puede comprar.' : 'Venta abierta. Ya pueden comprar.')}>{shop.is_open ? 'Cerrar la venta' : 'Abrir la venta'}</button>
          </div>
          <p className="muted">{shop.is_open ? 'Los pagos son reales y llegan a tu cuenta de Stripe.' : why || 'Todo listo. Al abrirla, los pagos son reales.'}</p>
          <form className="tj-price" onSubmit={(e) => { e.preventDefault(); savePrice(); }}>
            <label htmlFor="tj-p">Precio por tarjeta (USD)</label>
            <input id="tj-p" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
            <button className="btn ghost" disabled={busy === 'shop'}>Guardar precio</button>
          </form>
          <div className="actions">
            <a className="btn dark" href={SHOP}>Abrir Card Studio</a>
            <button type="button" className="btn ghost" onClick={() => void copy(SHOP)}>Copiar enlace de la tienda</button>
          </div>
        </section>
      )}
      {tab === 'tienda' && missing !== null && missing > 0 && (
        <section className="card tj-card">
          <h2>{missing === ART.length ? 'Falta subir tus diseños' : `Faltan ${missing} de ${ART.length} diseños`}</h2>
          <p className="muted">Se suben una sola vez y quedan privados. Las tarjetas pagadas salen con ellos, sin marca de agua. Escoge «disenos-tarjetas.zip».</p>
          <label className={`btn dark tj-up${busy ? ' off' : ''}`}>{busy && busy !== 'shop' ? busy : 'Subir mis diseños'}<input type="file" accept=".zip,application/zip,image/webp" multiple disabled={Boolean(busy)} onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; void upload(f); }} /></label>
        </section>
      )}
      {shop && tab === 'tienda' && (
        <>
          <h2 className="tj-h">Pedidos</h2>
          <p className="muted">{sold.length ? `${sold.length} ${sold.length === 1 ? 'venta' : 'ventas'} · ${cash(sold.reduce((n, o) => n + o.amount_cents, 0))} antes de la comisión de Stripe y de los reembolsos` : 'Todavía no hay ventas. Las tarjetas que hagas sin cobrar también salen aquí.'}</p>
          {orders.map((o) => (
            <article key={o.id} className="card tj-row">
              <div>
                <h3>{o.status === 'erased' ? 'Tarjeta borrada' : o.title}</h3>
                <p className="muted">{o.is_free ? 'Sin cobrar' : cash(o.amount_cents, o.currency)} · {day(o.paid_at ?? o.created_at)} · {o.id.slice(0, 8).toUpperCase()}</p>
                {o.email && <p className="tj-mail">{o.email}</p>}
                {o.news && o.status !== 'erased' && <p className="muted">Recibe novedades{o.steps ? ` · seguimiento ${o.steps} de 2` : ''}</p>}
                {o.status === 'off' && <p className="tj-warn">Enlace apagado</p>}
                {o.status === 'paid' && !o.is_free && !o.emailed_at && <p className="tj-warn">El correo no salió</p>}
              </div>
              {(o.status === 'paid' || o.status === 'off') && (sure === o.id ? (
                <div className="actions">
                  <p>Se borran la tarjeta, sus fotos y el correo de la clienta. No se puede deshacer y no devuelve el dinero.</p>
                  <button type="button" className="btn dark small" disabled={busy === o.id} onClick={() => void act(o, 'erase', 'Tarjeta borrada.')}>Sí, borrar</button>
                  <button type="button" className="btn ghost small" onClick={() => setSure('')}>No borrar</button>
                </div>
              ) : (
                <div className="actions">
                  {o.status === 'paid' && <a className="btn ghost small" href={cardLink(o)} target="_blank" rel="noopener noreferrer">Ver</a>}
                  {o.status === 'paid' && <button type="button" className="btn ghost small" onClick={() => void copy(cardLink(o))}>Copiar enlace</button>}
                  {o.status === 'paid' && o.email && <button type="button" className="btn ghost small" disabled={busy === o.id} onClick={() => void act(o, 'resend', 'Enlace reenviado a')}>Reenviar correo</button>}
                  <button type="button" className="btn ghost small" disabled={busy === o.id} onClick={() => void act(o, o.status === 'paid' ? 'off' : 'on', o.status === 'paid' ? 'Enlace apagado.' : 'Enlace encendido.')}>{o.status === 'paid' ? 'Apagar enlace' : 'Encender enlace'}</button>
                  <button type="button" className="btn ghost small" onClick={() => setSure(o.id)}>Borrar</button>
                </div>
              ))}
            </article>
          ))}
        </>
      )}
    </div>
  );
}
