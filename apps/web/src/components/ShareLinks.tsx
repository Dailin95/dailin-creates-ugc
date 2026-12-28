import { loadPageName } from '../venta/MiCuenta';
import { SALE } from '../lib/edicion';
import { me } from '../lib/yo';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { linksLink, mediaKitLink, pageName, portfolioLink } from '../lib/share';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import './sharelinks.css';

/** Una fila con su enlace y los botones de copiar y compartir. */
export function ShareRow({ name, url }: { name: string; url: string }) {
  const toast = useToast();
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setDone(true);
      setTimeout(() => setDone(false), 1800);
      toast(`Link de tu ${name.toLowerCase()} copiado`);
    } catch {
      toast('No se pudo copiar. Mantén presionado el link para copiarlo.', 'error');
    }
  }
  return (
    <div className="sl-row">
      <div><b>{name}</b><a href={url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a></div>
      <span>
        <button type="button" className="btn pink small" aria-label={`Copiar link de ${name}`} onClick={() => void copy()}>{done ? 'Copiado ✓' : 'Copiar link'}</button>
        {'share' in navigator && <button type="button" className="btn ghost small" aria-label={`Compartir ${name}`} onClick={() => void navigator.share({ title: `${name} · ${me().brand}`, url }).catch(() => undefined)}>Compartir</button>}
      </span>
    </div>
  );
}

/** Portafolio y media kit listos para mandar. Un enlace que todavía no abre no se deja copiar. */
export function ShareLinks() {
  const [on, setOn] = useState<{ pf: boolean; kit: boolean; links: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    void (SALE ? loadPageName() : Promise.resolve('')).then(() => Promise.all([
      supabase.from('portfolio_settings').select('is_published').maybeSingle(),
      supabase.from('media_kits').select('is_published'),
      supabase.from('link_pages').select('is_published').maybeSingle()
    ])).then(([p, k, l]) => {
      if (!live) return;
      if (p.error || k.error || l.error) return setFailed(true);
      setOn({ pf: Boolean((p.data as { is_published: boolean } | null)?.is_published), kit: ((k.data ?? []) as { is_published: boolean }[]).some((x) => x.is_published), links: Boolean((l.data as { is_published: boolean } | null)?.is_published) });
    });
    return () => { live = false; };
  }, []);
  const off = (name: string, to: string) => (
    <div className="sl-row"><div><b>{name}</b><small>Todavía no es público</small></div><span><Link className="btn ghost small" to={to}>Publicarlo</Link></span></div>
  );
  return (
    <section className="card sl" aria-label="Links para marcas">
      <h2>Tus links para marcas</h2>
      {failed && <p className="muted">No cargaron. Toca el botón de actualizar, arriba.</p>}
      {!failed && !on && <div className="skeleton" />}
      {SALE && on && !pageName() && <div className="sl-row"><div><b>Tu página</b><small>Falta escoger su nombre</small></div><span><Link className="btn ghost small" to="/centro/ajustes">Escogerlo</Link></span></div>}
      {on && (!SALE || pageName()) && (on.pf ? <ShareRow name="Portafolio" url={portfolioLink()} /> : off('Portafolio', '/centro/portafolio'))}
      {on && (!SALE || pageName()) && (on.kit ? <ShareRow name="Media kit" url={mediaKitLink()} /> : off('Media kit', '/centro/media-kit'))}
      {on && (!SALE || pageName()) && (on.links ? <ShareRow name="Página de links" url={linksLink()} /> : off('Página de links', '/centro/links'))}
    </section>
  );
}
