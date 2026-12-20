import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';

type Settings = { display_name: string | null; headline: string | null; bio: string | null };
type Item = { id: string; title: string; description: string | null; brand_name: string | null };

// Página pública: solo lee filas publicadas (política anon de RLS). Sin datos de ejemplo.
export function Portfolio() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const s = await supabase.from('portfolio_settings').select('display_name,headline,bio').eq('is_published', true).maybeSingle();
      const i = await supabase.from('portfolio_items').select('id,title,description,brand_name').eq('is_published', true).order('sort_order');
      setSettings((s.data as Settings | null) ?? null);
      setItems((i.data as Item[] | null) ?? []);
      setReady(true);
    })();
  }, []);

  return (
    <div className="public">
      <div className="aura" aria-hidden="true" />
      <header className="public-head">
        <span className="brand-name">
          Dailin <i>Creates</i>
        </span>
        <Link to="/centro" className="btn dark small">Entrar</Link>
      </header>
      <main className="public-main">
        <h1 className="display">{settings?.display_name ?? 'Portafolio en construcción'}</h1>
        {settings?.headline && <p className="lead">{settings.headline}</p>}
        {settings?.bio && <p>{settings.bio}</p>}
        {ready && items.length === 0 && <p className="lead">Aún no hay trabajos publicados.</p>}
        <div className="grid">
          {items.map((it) => (
            <article key={it.id} className="tile butter">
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
