import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { handle, mediaUrl, readContent, type Content, type Socials } from '../lib/portfolio';
import './portfolio.css';

type Settings = {
  display_name: string | null;
  headline: string | null;
  bio: string | null;
  contact_email: string | null;
  socials: Socials | null;
  sections: unknown;
  is_published: boolean;
};
type Item = {
  id: string;
  title: string;
  description: string | null;
  brand_name: string | null;
  category: string | null;
  media_path: string | null;
  media_kind: 'video' | 'image' | null;
};

function Reveal({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setOn(true);
      return;
    }
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          setOn(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`rv${on ? ' in' : ''} ${className}`}>
      {children}
    </div>
  );
}

// Página pública: solo lee lo publicado (RLS anon). Con ?preview=1 y sesión iniciada, la dueña ve también lo no publicado.
export function Portfolio({ forcePreview = false }: { forcePreview?: boolean }) {
  const [params] = useSearchParams();
  const wantsPreview = forcePreview || params.get('preview') === '1';
  const [settings, setSettings] = useState<Settings | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [ready, setReady] = useState(false);
  const [preview, setPreview] = useState(false);
  const [cat, setCat] = useState('Todo');
  const [box, setBox] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      let owner = false;
      if (wantsPreview) owner = Boolean((await supabase.auth.getSession()).data.session);
      setPreview(owner);
      let sq = supabase
        .from('portfolio_settings')
        .select('display_name,headline,bio,contact_email,socials,sections,is_published');
      let iq = supabase
        .from('portfolio_items')
        .select('id,title,description,brand_name,category,media_path,media_kind')
        .order('sort_order');
      if (!owner) {
        sq = sq.eq('is_published', true);
        iq = iq.eq('is_published', true);
      }
      const [s, i] = await Promise.all([sq.maybeSingle(), iq]);
      setSettings((s.data as Settings | null) ?? null);
      setItems((i.data as Item[] | null) ?? []);
      setReady(true);
    })();
  }, [wantsPreview]);

  useEffect(() => {
    if (settings?.display_name) document.title = `${settings.display_name}${settings.headline ? ' · ' + settings.headline : ''}`;
  }, [settings]);

  const content: Content = useMemo(() => readContent(settings?.sections), [settings]);
  const cats = useMemo(() => ['Todo', ...Array.from(new Set(items.map((i) => i.category).filter((c): c is string => !!c)))], [items]);
  const shown = cat === 'Todo' ? items : items.filter((i) => i.category === cat);
  const ig = handle(settings?.socials?.instagram);
  const tt = handle(settings?.socials?.tiktok);
  const email = settings?.contact_email ?? '';
  const [first, ...rest] = (settings?.display_name ?? '').split(' ');

  async function copy() {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* sin portapapeles */
    }
  }

  if (ready && !settings) {
    return (
      <div className="public">
        <div className="aura" aria-hidden="true" />
        <main className="pf">
          <div className="pf-hero">
            <h1>Muy pronto.</h1>
            <p>Este portafolio se está preparando.</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="public">
      <div className="aura" aria-hidden="true" />
      {preview && (
        <div className="pf-prev">
          Vista previa: {settings?.is_published ? 'publicado' : 'aún NO publicado'}
          {forcePreview && <> · <Link to="/centro/portafolio">← Volver al editor</Link></>}
        </div>
      )}
      <div className="pf">
        <nav className="pf-nav">
          <span className="brand-name">
            Dailin <i>Creates</i>
          </span>
          {email && <a href={`mailto:${email}`}>Hablemos</a>}
        </nav>

        <header className="pf-hero">
          <small>UGC · Creación de contenido</small>
          <h1>
            {first || '…'}
            {rest.length > 0 && <i>{rest.join(' ')}</i>}
          </h1>
          {settings?.headline && <p>{settings.headline}</p>}
          <div className="pf-cta">
            {items.length > 0 && <a className="btn dark" href="#trabajo">Ver trabajo</a>}
            {email && <a className="btn ghost" href={`mailto:${email}`}>Escríbeme</a>}
          </div>
          {content.specialties.length > 0 && (
            <div className="pf-chips">
              {content.specialties.map((s) => (
                <span key={s} className="pf-chip">{s}</span>
              ))}
            </div>
          )}
        </header>

        <section id="trabajo" className="pf-sec">
          <Reveal>
            <h2>Trabajo</h2>
            <p className="sub">Videos y fotos reales, hechos por mí.</p>
          </Reveal>
          {ready && items.length === 0 && <div className="pf-empty">{preview ? 'Aquí irán tus muestras. Súbelas en Portafolio, sección Muestras.' : 'Pronto publicaré mis primeras muestras.'}</div>}
          {cats.length > 2 && (
            <div className="pf-filter">
              {cats.map((c) => (
                <button key={c} className={c === cat ? 'on' : ''} onClick={() => setCat(c)}>
                  {c}
                </button>
              ))}
            </div>
          )}
          <div className="pf-grid">
            {shown.map((it) => (
              <Reveal key={it.id}>
                <article className="pf-work">
                  {it.media_path && it.media_kind === 'video' && (
                    <div className="pf-media">
                      <video src={`${mediaUrl(it.media_path)}#t=0.1`} controls playsInline preload="metadata" />
                    </div>
                  )}
                  {it.media_path && it.media_kind === 'image' && (
                    <button className="pf-media" onClick={() => setBox(mediaUrl(it.media_path as string))} aria-label={`Ampliar ${it.title}`}>
                      <img src={mediaUrl(it.media_path)} alt={it.title} loading="lazy" />
                    </button>
                  )}
                  <div className="cap">
                    <b>{it.title}</b>
                    {(it.brand_name || it.category) && <span>{[it.brand_name, it.category].filter(Boolean).join(' · ')}</span>}
                    {it.description && <p>{it.description}</p>}
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        {(content.services.length > 0 || preview) && (
          <section className="pf-sec">
            <Reveal>
              <h2>Qué hago</h2>
              {preview && content.services.length === 0 && <div className="pf-empty">Vacío. Se llena en Portafolio, sección Qué hago.</div>}
              <ul className="pf-list">
                {content.services.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </Reveal>
          </section>
        )}

        {(settings?.bio || preview) && (
          <section className="pf-sec">
            <Reveal>
              <h2>Sobre mí</h2>
              {settings?.bio ? <p className="pf-about">{settings.bio}</p> : <div className="pf-empty">Vacío. Se llena en Portafolio, sección Sobre mí.</div>}
            </Reveal>
          </section>
        )}

        {(content.faq.length > 0 || preview) && (
          <section className="pf-sec">
            <Reveal>
              <h2>Preguntas frecuentes</h2>
              {preview && content.faq.length === 0 && <div className="pf-empty">Vacío. Se llena en Portafolio, sección Preguntas frecuentes.</div>}
              {content.faq.map((f) => (
                <details key={f.q}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </Reveal>
          </section>
        )}

        <Reveal>
          <section className="pf-contact" id="contacto">
            <h2>Creemos algo juntos.</h2>
            <p>¿Tienes un producto o una idea? Cuéntame.</p>
            {email && (
              <>
                <a className="mail" href={`mailto:${email}`}>{email}</a>
                <div>
                  <button className="btn pink small" onClick={() => void copy()}>{copied ? 'Copiado' : 'Copiar correo'}</button>
                </div>
              </>
            )}
            {(ig || tt) && (
              <div className="soc">
                {ig && <a href={`https://instagram.com/${ig}`} target="_blank" rel="noreferrer">Instagram</a>}
                {tt && <a href={`https://tiktok.com/@${tt}`} target="_blank" rel="noreferrer">TikTok</a>}
              </div>
            )}
          </section>
        </Reveal>

        <footer className="pf-foot">
          © {new Date().getFullYear()} {settings?.display_name ?? 'Dailin Creates'} · <Link to="/centro">Entrar</Link>
        </footer>
      </div>

      {box && (
        <button className="pf-box" onClick={() => setBox(null)} aria-label="Cerrar">
          <img src={box} alt="" />
        </button>
      )}
    </div>
  );
}
