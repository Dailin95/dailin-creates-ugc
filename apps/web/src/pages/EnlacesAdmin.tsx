import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LinksView } from '../components/LinksView';
import { ShareRow } from '../components/ShareLinks';
import { DEFAULT_PAGE, FIXED, PARTS, linkUrl, newLink, readPage, type LinkItem, type LinkPage, type Part } from '../lib/enlaces';
import { linksData, loadLinksRaw, type LinksRaw } from '../lib/enlacesdata';
import { linksLink } from '../lib/share';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import './portfolio.css';
import './enlaces.css';

const WHY: Record<string, string> = { 'media-kit': 'Sale si tu media kit es público.', paquetes: 'El precio sale de tu portafolio.', correo: 'Usa el correo de tu portafolio.' };

/** Editor del centro de links: textos, botones y qué partes salen, con vista previa. */
export function EnlacesAdmin() {
  const toast = useToast();
  const [page, setPage] = useState<LinkPage | null>(null);
  const [live, setLive] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string[]>([]);
  const [lang, setLang] = useState<'es' | 'en'>('es');
  const [raw, setRaw] = useState<LinksRaw | null>(null);
  useEffect(() => {
    void loadLinksRaw().then(setRaw);
    void supabase.from('link_pages').select('content,is_published').maybeSingle().then(({ data, error }) => {
      if (error) return setFailed(true);
      const row = data as { content: unknown; is_published: boolean } | null;
      setPage(row ? readPage(row.content) : DEFAULT_PAGE);
      setLive(row?.is_published ?? false);
    });
  }, []);
  if (failed) return <><h1 className="h1">Mis links</h1><p className="lead">No cargó. Toca el botón de actualizar, arriba.</p></>;
  if (!page) return <><h1 className="h1">Mis links</h1><div className="skeleton" /></>;

  const up = (p: Partial<LinkPage>) => setPage({ ...page, ...p });
  const set = (id: string, p: Partial<LinkItem>) => up({ items: page.items.map((l) => (l.id === id ? { ...l, ...p } : l)) });
  const move = (i: number, by: number) => {
    const items = [...page.items];
    [items[i], items[i + by]] = [items[i + by], items[i]];
    up({ items });
  };
  async function store(show = live) {
    if (!page) return;
    const bad = page.items.find((l) => !l.hidden && l.id !== 'correo' && (!linkUrl(l.url) || !(l.es || l.en).trim()));
    if (bad) return toast(`Revisa el botón «${bad.es || bad.en || 'nuevo'}»: le falta el texto o el link no sirve.`, 'error');
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const { error } = u.user ? await supabase.from('link_pages').upsert({ owner_id: u.user.id, content: page, is_published: show, updated_at: new Date().toISOString() }) : { error: true };
    setBusy(false);
    if (error) return toast('No se pudo guardar. Inténtalo otra vez.', 'error');
    setLive(show);
    toast(show !== live ? (show ? 'Publicado. Ya puedes copiar tu link.' : 'Tu página de links ya no es pública.') : show ? 'Guardado. Ya se ve en tu link.' : 'Guardado. Todavía no es público.');
  }
  const { data, look } = linksData(raw, lang);
  const text = (k: 'hi' | 'title' | 'mark' | 'text', label: string, hint = '') => (
    <label>{label}<input value={page[k][lang]} placeholder={hint} onChange={(e) => up({ [k]: { ...page[k], [lang]: e.target.value } })} /></label>
  );
  const [name, note] = lang === 'es' ? (['es', 'noteEs'] as const) : (['en', 'noteEn'] as const);
  return (
    <>
      <h1 className="h1">Mis links</h1>
      <p className="lead">Una sola página con todo lo tuyo, para tu bio de Instagram y TikTok.</p>
      <section className="card" aria-label="Tu link">
        {live ? <><ShareRow name="Página de links" url={linksLink()} /><Link className="btn dark small" to="/centro/visitas?de=links">Ver visitas</Link> <button type="button" className="btn ghost small" disabled={busy} onClick={() => window.confirm('¿Ocultar tu página de links? El link de tu bio dejará de mostrarla.') && void store(false)}>Ocultar</button></>
          : <><p style={{ marginTop: 0 }}>Todavía no es pública. Mira abajo cómo queda y publícala cuando te guste.</p><button type="button" className={`btn pink${busy ? ' busy' : ''}`} disabled={busy} onClick={() => void store(true)}>Publicar y tener mi link</button></>}
      </section>
      <div className="lka">
        <div>
          <div className="actions" role="group" aria-label="Idioma que editas" style={{ marginBottom: 12 }}>
            <button type="button" aria-pressed={lang === 'es'} className={`btn small ${lang === 'es' ? 'pink' : 'ghost'}`} onClick={() => setLang('es')}>Español</button>
            <button type="button" aria-pressed={lang === 'en'} className={`btn small ${lang === 'en' ? 'pink' : 'ghost'}`} onClick={() => setLang('en')}>English</button>
          </div>
          <form className="card form" onSubmit={(e) => { e.preventDefault(); void store(); }}>
            {text('hi', 'Saludo')}
            {text('title', 'Título')}
            {text('mark', 'Final del título, en rosa')}
            {text('text', 'Frase debajo', data.bio)}
            <h2>Botones</h2>
            <ul className="lka-items">
              {page.items.map((l, i) => (
                <li key={l.id} className={l.hidden ? 'off' : ''}>
                  <details open={open.includes(l.id)} onToggle={(e) => { const on = e.currentTarget.open; setOpen((o) => (o.includes(l.id) === on ? o : on ? [...o, l.id] : o.filter((x) => x !== l.id))); }}>
                    <summary>{l[name] || l.es || l.en || 'Botón nuevo'}<small>{l.hidden ? 'Oculto' : l.big ? 'Grande' : ''}</small></summary>
                    <label>Texto<input value={l[name]} onChange={(e) => set(l.id, { [name]: e.target.value })} /></label>
                    <label>Detalle (opcional)<input value={l[note]} onChange={(e) => set(l.id, { [note]: e.target.value })} /></label>
                    {FIXED.includes(l.id) ? WHY[l.id] && <p className="muted">{WHY[l.id]}</p> : <label>Link<input inputMode="url" autoCapitalize="none" autoCorrect="off" value={l.url} placeholder="https://…" onChange={(e) => set(l.id, { url: e.target.value })} /></label>}
                    <div className="actions">
                      <button type="button" className="btn ghost small" aria-pressed={l.big} onClick={() => set(l.id, { big: !l.big })}>{l.big ? 'Pasar a la lista' : 'Hacerlo grande'}</button>
                      {!FIXED.includes(l.id) && <button type="button" className="btn ghost small" onClick={() => window.confirm('¿Quitar este botón?') && up({ items: page.items.filter((x) => x.id !== l.id) })}>Quitar</button>}
                    </div>
                  </details>
                  <span>
                    <button type="button" aria-label={`Subir ${l.es}`} disabled={!i} onClick={() => move(i, -1)}>↑</button>
                    <button type="button" aria-label={`Bajar ${l.es}`} disabled={i === page.items.length - 1} onClick={() => move(i, 1)}>↓</button>
                    <button type="button" aria-label={`${l.hidden ? 'Mostrar' : 'Ocultar'} ${l.es}`} onClick={() => set(l.id, { hidden: !l.hidden })}>{l.hidden ? 'Mostrar' : 'Ocultar'}</button>
                  </span>
                </li>
              ))}
            </ul>
            <button type="button" className="btn ghost small" onClick={() => { const n = newLink(); up({ items: [...page.items, n] }); setOpen((o) => [...o, n.id]); }}>+ Agregar un link</button>
            <h2>Qué más sale</h2>
            <div className="lka-parts">
              {(Object.keys(PARTS) as Part[]).map((p) => {
                const on = !page.hide.includes(p);
                return <button key={p} type="button" className={`btn small ${on ? 'pink' : 'ghost'}`} aria-pressed={on} onClick={() => up({ hide: on ? [...page.hide, p] : page.hide.filter((x) => x !== p) })}>{on ? '✓ ' : ''}{PARTS[p]}</button>;
              })}
            </div>
            <div className="actions"><button className={`btn pink${busy ? ' busy' : ''}`} disabled={busy}>Guardar</button></div>
          </form>
        </div>
        <section aria-label="Vista previa" className="lka-view"><div className="pfx pop lk-page" style={look}><LinksView page={page} data={data} lang={lang} as="h2" /></div></section>
      </div>
    </>
  );
}
