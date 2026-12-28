import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import './tarjetas.css';
import '../venta/venta.css';

const PAGE = `${window.location.origin}/tarjetas/mi-centro/`;
const cash = (c: number, cur = 'USD') => new Intl.NumberFormat('es-US', { style: 'currency', currency: cur }).format(c / 100);
const day = (v: string) => new Date(v).toLocaleDateString('es', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
type Shop = { price_cents: number; is_open: boolean; follow: boolean; address: string };
type Order = { id: string; status: 'paid' | 'refunded' | 'off'; email: string; name: string; news: boolean; is_free: boolean; amount_cents: number; currency: string; paid_at: string | null; account_at: string | null; emailed_at: string | null; steps: number; created_at: string };
type St = { connected: boolean; live?: boolean; charges?: boolean; hook?: boolean; accounts?: { members: number; active: number } | null };
type Mail = { subject: string; html: string };
const NAMES = ['Bienvenida', 'Día 2', 'Día 5', 'Día 10', 'Código'];
const WHY: Record<string, string> = { session: 'Tu sesión venció. Entra otra vez.', email: 'Revisa el correo.', mail: 'El correo no salió. Prueba en un rato.', accounts: 'La base de las compradoras no respondió. Prueba otra vez.', stripe: 'Stripe no respondió. Prueba otra vez.', taken: 'Ese correo ya tiene otra cuenta.' };
async function call<T = { ok: boolean; to?: string; account?: boolean; mail?: boolean }>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('venta', { body });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const code = ctx instanceof Response ? ((await ctx.json().catch(() => ({}))) as { error?: string }).error ?? '' : '';
    throw new Error(WHY[code] ?? 'No se pudo conectar. Prueba otra vez.');
  }
  return data as T;
}

/** Vender Mi Centro: precio, abrir la venta, quién compró y los correos. Los datos de las compradoras viven en otra base: aquí no se ven. */
export function Venta() {
  const toast = useToast();
  const [shop, setShop] = useState<Shop | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [st, setSt] = useState<St | null>(null);
  const [price, setPrice] = useState('');
  const [addr, setAddr] = useState('');
  const [mails, setMails] = useState<Mail[]>([]);
  const [see, setSee] = useState(-1);
  const [gift, setGift] = useState({ email: '', name: '' });
  const [fix, setFix] = useState<{ id: string; email: string } | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [s, o] = await Promise.all([
      supabase.from('center_shop').select('price_cents,is_open,follow,address').maybeSingle(),
      supabase.from('center_orders').select('id,status,email,name,news,is_free,amount_cents,currency,paid_at,account_at,emailed_at,steps,created_at').neq('status', 'pending').order('created_at', { ascending: false }).limit(300)
    ]);
    if (s.error || o.error || !s.data) return setError('No pude cargar la venta. Toca «Actualizar» arriba.');
    const row = s.data as Shop;
    setShop(row);
    setPrice((row.price_cents / 100).toFixed(2));
    setAddr(row.address);
    setOrders((o.data ?? []) as Order[]);
    setError('');
  }, []);
  useEffect(() => void load(), [load]);
  useEffect(() => { call<St>({ action: 'status' }).then(setSt).catch(() => setSt({ connected: false })); }, []);

  async function save(p: Partial<Shop>, ok: string) {
    setBusy('shop');
    const { data: u } = await supabase.auth.getUser();
    const { error: e } = await supabase.from('center_shop').update({ ...p, updated_at: new Date().toISOString() }).eq('owner_id', u.user?.id ?? '');
    setBusy('');
    if (e) return toast('No se pudo guardar. Prueba otra vez.', 'error');
    setShop((s) => s && { ...s, ...p });
    toast(ok);
  }
  async function act(body: Record<string, unknown>, ok: string) {
    setBusy(String(body.id ?? body.action));
    try {
      const r = await call(body);
      toast(r.account === false || r.mail === false ? 'Quedó a medias: toca «Reenviar acceso».' : ok, r.mail === false ? 'error' : 'ok');
      setFix(null);
      await load();
    } catch (e) { toast((e as Error).message, 'error'); }
    setBusy('');
  }
  async function preview() {
    setBusy('mails');
    try { setMails((await call<{ mails: Mail[] }>({ action: 'preview' })).mails); setSee(0); } catch (e) { toast((e as Error).message, 'error'); }
    setBusy('');
  }
  async function copy() {
    try { await navigator.clipboard.writeText(PAGE); toast('Enlace copiado.'); } catch { toast('No se pudo copiar. Mantén presionado el enlace.', 'error'); }
  }
  const can = st?.connected === true && st.charges !== false && st.hook !== false && Boolean(st.accounts);
  const why = st === null ? 'Revisando todo…' : !st.connected ? 'No pude conectar con Stripe.' : st.charges === false ? 'Stripe todavía no te deja cobrar.' : st.hook === false ? 'Falta conectar los avisos de pago de Stripe. Toca «Actualizar».' : !st.accounts ? 'La base de las compradoras no responde. Prueba en un rato.' : '';
  const sold = orders.filter((o) => !o.is_free && o.status !== 'refunded');
  return (
    <div className="tj">
      <h1 className="h1">Vender Mi Centro</h1>
      <p className="lead">La versión de tu Centro para otras creadoras, vacía y con su propia base. Nadie ve lo tuyo y tú no ves lo de ellas.</p>
      {error && <div className="error" role="alert">{error}</div>}
      {!shop && !error && <div className="skeleton" />}
      {shop && (
        <>
          <section className="card tj-card">
            <div className="tj-top">
              <h2>{shop.is_open ? 'La venta está abierta' : 'La venta está cerrada'}</h2>
              <button type="button" className={`btn ${shop.is_open ? 'ghost' : 'dark'}`} disabled={busy === 'shop' || (!shop.is_open && !can)} onClick={() => void save({ is_open: !shop.is_open }, shop.is_open ? 'Venta cerrada. Quienes ya compraron siguen entrando.' : 'Venta abierta. Ya pueden comprar.')}>{shop.is_open ? 'Cerrar la venta' : 'Abrir la venta'}</button>
            </div>
            <p className="muted">{shop.is_open ? 'Los pagos son reales y llegan a tu cuenta de Stripe.' : why || 'Todo listo. Al abrirla, los pagos son reales.'}</p>
            <form className="tj-price" onSubmit={(e) => { e.preventDefault(); const c = Math.round(Number(price.replace(',', '.')) * 100); if (!Number.isFinite(c) || c < 100 || c > 99_900) return toast('Escribe un precio entre $1 y $999.', 'error'); void save({ price_cents: c }, `Precio guardado: ${cash(c)}, una sola vez.`); }}>
              <label htmlFor="vn-p">Precio, pago único (USD)</label>
              <input id="vn-p" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
              <button className="btn ghost" disabled={busy === 'shop'}>Guardar precio</button>
            </form>
            <div className="actions"><a className="btn dark" href={PAGE}>Ver la página de venta</a><button type="button" className="btn ghost" onClick={() => void copy()}>Copiar enlace</button></div>
          </section>

          <section className="card tj-card form">
            <h2>Dar acceso sin cobrar</h2>
            <p className="muted">Para probarlo tú o regalarlo. Le llega el correo de bienvenida.</p>
            <label>Correo<input type="email" autoCapitalize="none" value={gift.email} onChange={(e) => setGift({ ...gift, email: e.target.value })} /></label>
            <label>Nombre<input value={gift.name} onChange={(e) => setGift({ ...gift, name: e.target.value })} /></label>
            <button type="button" className="btn dark" disabled={busy === 'gift' || !gift.email.trim()} onClick={() => void act({ action: 'gift', ...gift }, 'Acceso listo. Ya le llegó su correo.').then(() => setGift({ email: '', name: '' }))}>Dar acceso</button>
          </section>

          <section className="card tj-card form">
            <h2>Correos</h2>
            <p>La bienvenida sale siempre: es su acceso. Los tres de seguimiento salen los días 2, 5 y 10, solo a quien marcó la casilla al comprar.</p>
            <label>Dirección postal para el pie de los correos<input value={addr} maxLength={200} placeholder="Apartado postal o dirección del negocio" onChange={(e) => setAddr(e.target.value)} /></label>
            <p className="muted">La ley de Estados Unidos pide una dirección postal en los correos promocionales y la ven todas las que los reciben. Usa un apartado postal, no tu casa. Sin ella, los de seguimiento no salen.</p>
            <div className="actions">
              <button type="button" className="btn ghost" disabled={busy === 'shop'} onClick={() => void save({ address: addr.trim(), ...(addr.trim().length < 10 ? { follow: false } : {}) }, 'Dirección guardada.')}>Guardar dirección</button>
              <button type="button" className={`btn ${shop.follow ? 'ghost' : 'dark'}`} disabled={busy === 'shop' || (!shop.follow && shop.address.trim().length < 10)} onClick={() => void save({ follow: !shop.follow }, shop.follow ? 'Seguimiento apagado.' : 'Seguimiento encendido.')}>{shop.follow ? 'Apagar seguimiento' : 'Encender seguimiento'}</button>
              <button type="button" className="btn ghost" disabled={busy === 'mails'} onClick={() => void preview()}>Ver los correos</button>
            </div>
            {see >= 0 && mails[see] && (
              <>
                <div className="chips" role="group" aria-label="Correo">{NAMES.map((n, i) => <button type="button" key={n} className={`chip-btn${i === see ? ' on' : ''}`} aria-pressed={i === see} onClick={() => setSee(i)}>{n}</button>)}</div>
                <p><b>Asunto:</b> {mails[see].subject}</p>
                <iframe className="vn-mail" title={`Correo: ${NAMES[see]}`} sandbox="" srcDoc={mails[see].html} />
                <button type="button" className="btn dark small" disabled={busy === 'preview'} onClick={() => void act({ action: 'preview', send: see }, 'Prueba enviada a tu correo.')}>Mandármelo de prueba</button>
              </>
            )}
          </section>

          <h2 className="tj-h">Quién lo tiene</h2>
          <p className="muted">{sold.length ? `${sold.length} ${sold.length === 1 ? 'venta' : 'ventas'} · ${cash(sold.reduce((n, o) => n + o.amount_cents, 0))} antes de la comisión de Stripe` : 'Todavía no hay ventas.'}{st?.accounts ? ` · ${st.accounts.active} ${st.accounts.active === 1 ? 'cuenta activa' : 'cuentas activas'}` : ''}</p>
          {orders.map((o) => (
            <article key={o.id} className="card tj-row">
              <div>
                <h3>{o.name || o.email}</h3>
                <p className="muted">{o.is_free ? 'Sin cobrar' : cash(o.amount_cents, o.currency)} · {day(o.paid_at ?? o.created_at)} · {o.id.slice(0, 8).toUpperCase()}</p>
                <p className="tj-mail">{o.email}</p>
                {o.status === 'refunded' && <p className="tj-warn">Reembolsada, sin acceso</p>}
                {o.status === 'off' && <p className="tj-warn">Acceso apagado</p>}
                {o.status === 'paid' && !o.account_at && <p className="tj-warn">Falta abrir su cuenta</p>}
                {o.status === 'paid' && o.account_at && !o.emailed_at && <p className="tj-warn">El correo no salió</p>}
                {o.news && <p className="muted">Recibe novedades{o.steps ? ` · seguimiento ${o.steps} de 3` : ''}</p>}
              </div>
              {fix?.id === o.id ? (
                <div className="actions">
                  <input type="email" aria-label="Correo correcto" value={fix.email} onChange={(e) => setFix({ id: o.id, email: e.target.value })} />
                  <button type="button" className="btn dark small" disabled={busy === o.id} onClick={() => void act({ action: 'email', id: o.id, email: fix.email }, 'Correo corregido. Ya le llegó su acceso.')}>Guardar y enviar</button>
                  <button type="button" className="btn ghost small" onClick={() => setFix(null)}>Cancelar</button>
                </div>
              ) : o.status !== 'refunded' && (
                <div className="actions">
                  {o.status === 'paid' && <button type="button" className="btn ghost small" disabled={busy === o.id} onClick={() => void act({ action: 'resend', id: o.id }, `Acceso reenviado a ${o.email}.`)}>Reenviar acceso</button>}
                  {o.status === 'paid' && <button type="button" className="btn ghost small" onClick={() => setFix({ id: o.id, email: o.email })}>Corregir correo</button>}
                  <button type="button" className="btn ghost small" disabled={busy === o.id} onClick={() => { if (o.status === 'off' || window.confirm(`¿Apagar el acceso de ${o.email}? No borra lo suyo ni devuelve el dinero.`)) void act({ action: o.status === 'paid' ? 'off' : 'on', id: o.id }, o.status === 'paid' ? 'Acceso apagado.' : 'Acceso encendido.'); }}>{o.status === 'paid' ? 'Apagar acceso' : 'Encender acceso'}</button>
                </div>
              )}
            </article>
          ))}
        </>
      )}
    </div>
  );
}
