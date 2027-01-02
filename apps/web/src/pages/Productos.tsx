import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ShareRow } from '../components/ShareLinks';
import { linkUrl, readPage, type LinkPage } from '../lib/enlaces';
import { handle } from '../lib/portfolio';
import { COLS, EMPTY, onPage, toggled, type Product } from '../lib/productos';
import { linksLink, mediaKitLink, portfolioLink } from '../lib/share';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import './productos.css';

const cash = (c: number) => new Intl.NumberFormat('es-US', { style: 'currency', currency: 'USD' }).format(c / 100);
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
type Row = { key: string; kind: Product['kind']; name: string; about: string; price: string; url: string; state?: { ok: boolean; text: string }; count?: string; mails: { ok?: boolean; text: string }; edit: { to: string; label: string }; mailsTo?: string; own?: Product };
type Data = { rows: Row[]; links: { name: string; url: string }[]; closed: { name: string; to: string }[]; page: LinkPage | null; live: boolean };
type One = Record<string, unknown> | null;

/** Lee la página otra vez antes de cambiarla: puede haberla editado en otro dispositivo. */
async function toggleOnPage(name: string, url: string): Promise<LinkPage | null> {
  const { data, error } = await supabase.from('link_pages').select('content').maybeSingle();
  const { data: u } = await supabase.auth.getUser();
  if (error || !data || !u.user) return null;
  const next = toggled(readPage((data as { content: unknown }).content), name, url);
  const r = await supabase.from('link_pages').update({ content: next, updated_at: new Date().toISOString() }).eq('owner_id', u.user.id);
  return r.error ? null : next;
}

async function load(): Promise<Data> {
  const one = (t: string, c: string) => supabase.from(t).select(c).maybeSingle();
  const [shop, sold, cards, cardsSold, plan, people, page, mine, pf, kit] = await Promise.all([
    one('center_shop', 'price_cents,is_open,follow'), supabase.from('center_orders').select('status,is_free').in('status', ['paid', 'off']).limit(5000),
    one('card_shop', 'price_cents,is_open,follow'), supabase.from('card_orders').select('status,is_free').in('status', ['paid', 'off', 'erased']).limit(5000),
    one('planner_marketing', 'is_on'), supabase.from('planner_people').select('verified_at,news').limit(5000),
    one('link_pages', 'content,is_published'), supabase.from('products').select(COLS).order('position').order('created_at').limit(200),
    one('portfolio_settings', 'is_published,socials'), supabase.from('media_kits').select('is_published')
  ]);
  for (const r of [shop, sold, cards, cardsSold, plan, people, page, mine, pf, kit]) if (r.error) throw new Error(r.error.message);
  const v = (r: { data: unknown }) => r.data as One;
  const paid = (r: { data: unknown }) => ((r.data ?? []) as { is_free: boolean }[]).filter((x) => !x.is_free).length;
  const site = window.location.origin;
  const store = (s: One) => (s?.is_open ? { ok: true, text: 'A la venta' } : { ok: false, text: 'Venta cerrada' });
  const follow = (on: unknown, text: string) => (on ? { ok: true, text } : { ok: false, text: 'Seguimiento apagado' });
  const inside = ((people.data ?? []) as { verified_at: string | null }[]).filter((x) => x.verified_at).length;
  const rows: Row[] = [
    { key: 'centro', kind: 'vendo', name: 'Mi Centro', about: 'Tu command center para otras creadoras', price: `${cash(Number(v(shop)?.price_cents ?? 0))}, una vez`, url: `${site}/tarjetas/mi-centro/`, state: store(v(shop)), count: many(paid(sold), 'venta', 'ventas'), mails: follow(v(shop)?.follow, 'Bienvenida y 3 de seguimiento'), edit: { to: '/centro/venta', label: 'Precio y ventas' }, mailsTo: '/centro/venta?t=correos' },
    { key: 'tarjetas', kind: 'vendo', name: 'Card Studio', about: 'Tarjetas e invitaciones personalizadas', price: `${cash(Number(v(cards)?.price_cents ?? 0))} por tarjeta`, url: `${site}/tarjetas/`, state: store(v(cards)), count: many(paid(cardsSold), 'venta', 'ventas'), mails: follow(v(cards)?.follow, 'Entrega y 2 de seguimiento'), edit: { to: '/centro/tarjetas', label: 'Precio y pedidos' }, mailsTo: '/centro/tarjetas?t=correos' },
    { key: 'planner', kind: 'gratis', name: 'Planner gratis', about: 'El planner interactivo para creadoras', price: 'Gratis', url: `${site}/tarjetas/planner/`, state: { ok: true, text: 'Abierto' }, count: many(inside, 'persona', 'personas'), mails: follow(v(plan)?.is_on, 'Bienvenida y 4 de seguimiento'), edit: { to: '/centro/planner', label: 'Quién entró' }, mailsTo: '/centro/planner?t=correos' },
    ...((mine.data ?? []) as Product[]).map((p): Row => ({ key: p.id, kind: p.kind, name: p.name, about: p.about, price: p.price || (p.kind === 'gratis' ? 'Gratis' : ''), url: p.url, mails: { text: p.mails || 'Se manejan fuera del Centro' }, edit: { to: '', label: 'Editar' }, own: p }))
  ];
  const s = (v(pf)?.socials ?? {}) as { instagram?: string; tiktok?: string };
  const ig = handle(s.instagram), tt = handle(s.tiktok);
  const pages = [
    { name: 'Página de links', url: linksLink(), on: v(page)?.is_published === true, to: '/centro/links' },
    { name: 'Portafolio', url: portfolioLink(), on: v(pf)?.is_published === true, to: '/centro/portafolio' },
    { name: 'Media kit', url: mediaKitLink(), on: ((kit.data ?? []) as { is_published: boolean }[]).some((x) => x.is_published), to: '/centro/media-kit' }
  ];
  return {
    rows, page: v(page) ? readPage(v(page)!.content) : null, live: v(page)?.is_published === true, closed: pages.filter((p) => !p.on),
    links: [...pages.filter((p) => p.on), ...(ig ? [{ name: 'Instagram', url: `https://www.instagram.com/${ig}` }] : []), ...(tt ? [{ name: 'TikTok', url: `https://www.tiktok.com/@${tt}` }] : [])]
  };
}

/** Todo lo que vende, lo que regala y sus enlaces, con los correos de cada cosa a un toque. */
export function Productos() {
  const toast = useToast();
  const [d, setD] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState('');
  const [form, setForm] = useState<(typeof EMPTY & { id?: string }) | null>(null);
  const refresh = useCallback(() => load().then((x) => { setD(x); setFailed(false); }, () => setFailed(true)), []);
  useEffect(() => void refresh(), [refresh]);

  async function copy(text: string, ok: string) {
    try { await navigator.clipboard.writeText(text); toast(ok); } catch { toast('No se pudo copiar. Abre el link y cópialo desde ahí.', 'error'); }
  }
  async function toggle(r: Row) {
    setBusy(r.key);
    const was = Boolean(d?.page && onPage(d.page, r.url));
    const page = await toggleOnPage(r.name, r.url).catch(() => null);
    setBusy('');
    if (!page) return toast('No se pudo cambiar tu página de links. Intenta otra vez.', 'error');
    setD((x) => x && { ...x, page });
    toast(was ? 'Ya no sale en tu página de links.' : 'Agregado a tu página de links.');
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    const url = linkUrl(form.url);
    if (!form.name.trim()) return toast('Escribe el nombre.', 'error');
    if (!url.startsWith('https://')) return toast('Pega un link que empiece con https://', 'error');
    const row = { kind: form.kind, name: form.name.trim(), about: form.about.trim(), price: form.price.trim(), url, mails: form.mails.trim() };
    setBusy('form');
    const { error } = form.id ? await supabase.from('products').update(row).eq('id', form.id) : await supabase.from('products').insert({ ...row, position: d?.rows.length ?? 0 });
    setBusy('');
    if (error) return toast('No se pudo guardar. Intenta otra vez.', 'error');
    setForm(null);
    toast('Guardado');
    await refresh();
  }
  async function remove(id: string, name: string) {
    if (!window.confirm(`¿Quitar «${name}» de esta lista? El producto no se borra: solo deja de salir aquí.`)) return;
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) return toast('No se pudo quitar. Intenta otra vez.', 'error');
    setForm(null);
    toast('Ya no sale aquí.');
    await refresh();
  }
  const all = d ? [...d.rows.filter((r) => r.state?.ok !== false), ...d.links].map((r) => `${r.name}: ${r.url}`).join('\n') : '';
  const field = (k: 'name' | 'about' | 'price' | 'url' | 'mails', label: string, ph = '', max = 200) => <label>{label}<input value={form?.[k] ?? ''} maxLength={max} placeholder={ph} inputMode={k === 'url' ? 'url' : undefined} autoCapitalize={k === 'url' ? 'none' : undefined} onChange={(e) => setForm((f) => f && { ...f, [k]: e.target.value })} /></label>;
  const editor = form && (
    <form className="card pd-form" onSubmit={(e) => void save(e)}>
      <h3>{form.id ? 'Editar' : 'Agregar algo más'}</h3>
      <div className="vi-seg" role="group" aria-label="Tipo">{(['vendo', 'gratis'] as const).map((k) => <button key={k} type="button" aria-pressed={form.kind === k} onClick={() => setForm({ ...form, kind: k })}>{k === 'vendo' ? 'Lo vendo' : 'Es gratis'}</button>)}</div>
      {field('name', 'Nombre', '', 80)}{field('about', 'Qué es, en una frase')}{form.kind === 'vendo' && field('price', 'Precio', '$9.99', 40)}{field('url', 'Link', 'https://', 500)}{field('mails', 'Sus correos (dónde se manejan)', '', 300)}
      <div className="actions"><button className="btn dark" disabled={busy === 'form'}>Guardar</button><button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancelar</button>{form.id && <button type="button" className="btn ghost" onClick={() => void remove(form.id!, form.name)}>Quitar de la lista</button>}</div>
    </form>
  );
  const card = (r: Row) => form?.id && form.id === r.key ? <div key={r.key}>{editor}</div> : (
    <article key={r.key} className="card pd" aria-label={r.name}>
      <header><div><h3>{r.name}</h3><p className="muted">{r.about}</p></div>{r.price && <b>{r.price}</b>}</header>
      <ul>
        {r.state && <li className={r.state.ok ? 'on' : 'off'}>{r.state.text}{r.count && ` · ${r.count}`}</li>}
        <li className={r.mails.ok === undefined ? '' : r.mails.ok ? 'on' : 'off'}>Correos: {r.mails.text}</li>
      </ul>
      <div className="pd-go">
        {r.mailsTo && <Link className="btn dark small" to={r.mailsTo}>Sus correos</Link>}
        {r.own ? <button type="button" className="btn ghost small" onClick={() => setForm({ ...r.own! })}>Editar</button> : <Link className="btn ghost small" to={r.edit.to}>{r.edit.label}</Link>}
        <button type="button" className="btn ghost small" onClick={() => void copy(r.url, 'Link copiado')}>Copiar link</button>
        <a className="btn ghost small" href={r.url} target="_blank" rel="noreferrer">Abrir</a>
      </div>
      {d?.page && (r.state?.ok !== false || onPage(d.page, r.url)) && <button type="button" className="pd-page" aria-pressed={onPage(d.page, r.url)} disabled={busy === r.key} onClick={() => void toggle(r)}><i aria-hidden="true" />{onPage(d.page, r.url) ? 'Sale en tu página de links' : 'Poner en mi página de links'}</button>}
    </article>
  );
  return (
    <div className="pd-all">
      <header className="page-head"><h1>Mis productos</h1><p className="muted">Lo que vendes, lo que regalas y todos tus links.</p></header>
      {failed && <p className="error" role="alert">No pude cargar tus productos. Toca Actualizar.</p>}
      {!d && !failed && <div className="skeleton" />}
      {d && (
        <>
          <h2>Lo que vendes</h2>
          <div className="pd-grid">{d.rows.filter((r) => r.kind === 'vendo').map(card)}</div>
          <h2>Lo que regalas</h2>
          <div className="pd-grid">{d.rows.filter((r) => r.kind === 'gratis').map(card)}</div>
          {form && !form.id ? editor : <button type="button" className="btn ghost" onClick={() => setForm({ ...EMPTY })}>Agregar otro producto</button>}
          <h2>Tus páginas y redes</h2>
          <section className="card sl" aria-label="Tus páginas y redes">
            {d.links.map((l) => <ShareRow key={l.url} name={l.name} url={l.url} />)}
            {d.closed.map((l) => <div key={l.to} className="sl-row"><div><b>{l.name}</b><small>Todavía no es público</small></div><span><Link className="btn ghost small" to={l.to}>Publicarlo</Link></span></div>)}
          </section>
          <div className="actions"><button type="button" className="btn pink" onClick={() => void copy(all, 'Todos tus links copiados')}>Copiar todos los links</button><Link className="btn ghost" to="/centro/links">Editar mi página de links</Link></div>
          {!d.live && <p className="muted">Tu página de links todavía no es pública.</p>}
        </>
      )}
    </div>
  );
}
