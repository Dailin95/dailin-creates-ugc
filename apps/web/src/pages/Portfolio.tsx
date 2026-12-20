import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import './portfolio.css';

type Settings = { display_name: string | null; headline: string | null; bio: string | null };
type Item = { id: string; title: string; description: string | null; brand_name: string | null; category: string | null };

/** Titular que entra palabra por palabra (sin movimiento: aparece completo). */
function Words({ text }: { text: string }) {
  return (
    <>
      {text.split(' ').map((w, i, a) => (
        <span key={`${w}-${i}`} className="pf-word" style={{ '--i': i } as CSSProperties}>
          {w}
          {i < a.length - 1 ? ' ' : ''}
        </span>
      ))}
    </>
  );
}

// Página pública: solo lee filas publicadas (política anon de RLS). Sin datos de ejemplo.
export function Portfolio() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [ready, setReady] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (async () => {
      const s = await supabase.from('portfolio_settings').select('display_name,headline,bio').eq('is_published', true).maybeSingle();
      const i = await supabase.from('portfolio_items').select('id,title,description,brand_name,category').eq('is_published', true).order('sort_order');
      setSettings((s.data as Settings | null) ?? null);
      setItems((i.data as Item[] | null) ?? []);
      setReady(true);
    })();
  }, []);

  // Encabezado de vidrio al bajar.
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', on, { passive: true });
    on();
    return () => window.removeEventListener('scroll', on);
  }, []);

  // Los trabajos suben al llegar a la pantalla.
  useEffect(() => {
    const root = grid.current;
    if (!root || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
      },
      { threshold: 0.05, rootMargin: '0px 0px -5% 0px' }
    );
    root.querySelectorAll('.tile').forEach((el) => {
      el.classList.add('reveal');
      io.observe(el);
    });
    return () => io.disconnect();
  }, [items]);

  const title = settings?.display_name ?? 'Portafolio en construcción';

  return (
    <div className="public pf">
      <div className="aura" aria-hidden="true" />
      <header className={`public-head${scrolled ? ' glass' : ''}`}>
        <span className="brand-name">
          Dailin <i>Creates</i>
        </span>
        <Link to="/centro" className="btn dark small">Entrar</Link>
      </header>
      <main className="public-main">
        <h1 className="display">
          <Words text={title} />
        </h1>
        {settings?.headline && <p className="lead">{settings.headline}</p>}
        {settings?.bio && <p>{settings.bio}</p>}
        {!ready && <div className="skeleton" />}
        {ready && items.length === 0 && <p className="lead">Aún no hay trabajos publicados.</p>}
        <div className="grid" ref={grid}>
          {items.map((it) => (
            <article key={it.id} className="tile butter">
              {it.category && <span className="pf-cat">{it.category}</span>}
              <h2>{it.title}</h2>
              {it.brand_name && <p><b>{it.brand_name}</b></p>}
              {it.description && <p>{it.description}</p>}
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
