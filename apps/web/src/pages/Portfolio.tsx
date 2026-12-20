import { InquiryForm } from '../components/InquiryForm';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { EMPTY_CONTENT, handle, mediaUrl, readContent, type Content, type Socials } from '../lib/portfolio';
import { EMPTY_FORM, formToRow, type DraftForm } from '../lib/draft';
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

const GLYPHS = ['▣', '✦', '≋', '◐'];
const num = (i: number) => String(i + 1).padStart(2, '0');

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
      { threshold: 0.1 }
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

function Head({ kicker, children, sub }: { kicker: string; children: React.ReactNode; sub?: string }) {
  return (
    <Reveal className="pfx-head">
      <p className="pfx-kick">{kicker}</p>
      <h2>{children}</h2>
      {sub && <p className="pfx-sub">{sub}</p>}
    </Reveal>
  );
}

const Wave = () => (
  <svg className="pfx-wave" viewBox="0 0 1200 40" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 22 C 100 4, 200 38, 300 20 S 500 4, 600 22 S 800 38, 900 20 S 1100 6, 1200 22" fill="none" stroke="currentColor" strokeWidth="3" />
  </svg>
);

// Página pública: solo lee lo publicado (RLS anon). Con ?preview=1 y sesión, o dentro del centro, la dueña ve también lo no publicado.
export function Portfolio({ forcePreview = false }: { forcePreview?: boolean }) {
  const [params] = useSearchParams();
  const wantsPreview = forcePreview || params.get('preview') === '1';
  const [settings, setSettings] = useState<Settings | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [ready, setReady] = useState(false);
  const [preview, setPreview] = useState(false);
  const [cat, setCat] = useState('Todo');
  const [kind, setKind] = useState<'all' | 'video' | 'image'>('all');
  const [box, setBox] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      let owner = false;
      if (wantsPreview) owner = Boolean((await supabase.auth.getSession()).data.session);
      setPreview(owner);
      let sq = supabase.from('portfolio_settings').select('display_name,headline,bio,contact_email,socials,sections,is_published');
      let iq = supabase.from('portfolio_items').select('id,title,description,brand_name,category,media_path,media_kind').order('sort_order');
      if (!owner) {
        sq = sq.eq('is_published', true);
        iq = iq.eq('is_published', true);
      }
      const [s, i] = await Promise.all([sq.maybeSingle(), iq]);
      let st = (s.data as Settings | null) ?? null;
      if (owner) {
        // La dueña ve su borrador privado; el público solo ve lo publicado.
        const dr = await supabase.from('portfolio_drafts').select('content').maybeSingle();
        const content = (dr.data as { content: Partial<DraftForm> } | null)?.content;
        if (content && Object.keys(content).length) st = { ...(st ?? { is_published: false }), ...formToRow({ ...EMPTY_FORM, ...content }) } as Settings;
      }
      setSettings(st);
      setItems((i.data as Item[] | null) ?? []);
      setReady(true);
    })();
  }, [wantsPreview]);

  useEffect(() => {
    if (settings?.display_name) document.title = `${settings.display_name}${settings.headline ? ' · ' + settings.headline : ''}`;
  }, [settings]);

  const c: Content = useMemo(() => (settings ? readContent(settings.sections) : EMPTY_CONTENT), [settings]);
  const cats = useMemo(() => ['Todo', ...Array.from(new Set(items.map((i) => i.category).filter((x): x is string => !!x)))], [items]);
  const hasVideo = items.some((i) => i.media_kind === 'video');
  const hasImage = items.some((i) => i.media_kind === 'image');
  const shown = items.filter((i) => (cat === 'Todo' || i.category === cat) && (kind === 'all' || i.media_kind === kind));
  const ig = handle(settings?.socials?.instagram);
  const tt = handle(settings?.socials?.tiktok);
  const email = settings?.contact_email ?? '';
  const name = (settings?.display_name ?? '').replace(/\s+UGC$/i, '').trim();
  const [first, ...rest] = name.split(' ');
  const portrait = c.portrait ? mediaUrl(c.portrait) : '';
  const mail = (subject: string) => `mailto:${email}?subject=${encodeURIComponent(subject)}`;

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
      <div className="pfx">
        <div className="pfx-soon">
          <h1>Muy <i>pronto.</i></h1>
          <p>Este portafolio se está preparando.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pfx" id="inicio">
      {preview && (
        <div className="pfx-prev">
          Vista previa: {settings?.is_published ? 'publicado' : 'aún NO publicado'}
          {forcePreview && <> · <Link to="/centro/portafolio">← Volver al editor</Link></>}
        </div>
      )}
      <header className="pfx-nav">
        <a className="pfx-brand" href="#inicio">Dailin <i>Creates</i> UGC</a>
        <nav aria-label="Principal">
          <a href="#trabajo">Trabajo</a>
          <a href="#servicios">Servicios</a>
          <a href="#proceso">Proceso</a>
          <a href="#sobre-mi">Sobre mí</a>
        </nav>
        {email && <a className="pfx-pill ghost" href="#contacto">Hablemos</a>}
      </header>

      <section className="pfx-hero">
        {(c.kicker || preview) && <p className="pfx-kick">{c.kicker || 'UGC y dirección creativa'}</p>}
        <h1>
          <span>{first || '…'}</span>
          {rest.length > 0 && <i>{rest.join(' ')}.</i>}
        </h1>
        {settings?.headline && <p className="pfx-tag">{settings.headline}</p>}
        <div className="pfx-cta">
          <a className="pfx-pill solid" href="#trabajo">Ver mi trabajo <span aria-hidden="true">↓</span></a>
        </div>
        {portrait && (
          <figure className="pfx-portrait">
            <img src={portrait} alt={`Retrato de ${first ?? 'Dailin'}`} />
          </figure>
        )}
        {c.specialties.length > 0 && (
          <div className="pfx-chips" aria-label="Especialidades">
            {c.specialties.map((s, i) => (
              <span key={s} className="pfx-chip"><b aria-hidden="true">{GLYPHS[i % GLYPHS.length]}</b>{s}</span>
            ))}
          </div>
        )}
        <Wave />
      </section>

      {c.specialties.length > 0 && (
        <section className="pfx-sec">
          <Head kicker="La edición creativa" sub="Distintos productos. Infinitas posibilidades creativas.">
            Hecha para <i>conectar.</i>
          </Head>
          <div className="pfx-spec">
            {c.specialties.map((s, i) => (
              <Reveal key={s}>
                <a className="pfx-spec-card" href="#trabajo" onClick={() => setCat(cats.includes(s) ? s : 'Todo')}>
                  <em>{num(i)}</em>
                  <strong>{s}</strong>
                </a>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {c.specialties.length > 1 && (
        <div className="pfx-marquee" aria-hidden="true">
          <div>
            {[0, 1].map((k) => (
              <span key={k}>
                {c.specialties.map((s) => (
                  <i key={s + k}>{s}<b>·</b></i>
                ))}
              </span>
            ))}
          </div>
        </div>
      )}

      <section id="trabajo" className="pfx-sec">
        <Head kicker="Biblioteca" sub="Videos y fotos reales, hechos por mí.">
          Historias <i>en movimiento.</i>
        </Head>
        {hasVideo && hasImage && (
          <div className="pfx-filter">
            {([['all', 'Todo'], ['video', 'Videos'], ['image', 'Fotos']] as const).map(([k, l]) => (
              <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{l}</button>
            ))}
          </div>
        )}
        {cats.length > 2 && (
          <div className="pfx-filter">
            {cats.map((x) => (
              <button key={x} className={x === cat ? 'on' : ''} onClick={() => setCat(x)}>{x}</button>
            ))}
          </div>
        )}
        {ready && items.length === 0 && (
          <div className="pfx-empty">{preview ? 'Aquí irán tus muestras. Súbelas en Portafolio, sección Muestras.' : 'Pronto publicaré mis primeras muestras.'}</div>
        )}
        <div className="pfx-grid">
          {shown.map((it) => (
            <Reveal key={it.id}>
              <article className="pfx-work">
                {it.media_path && it.media_kind === 'video' && (
                  <div className="pfx-media"><video src={`${mediaUrl(it.media_path)}#t=0.1`} controls playsInline preload="metadata" /></div>
                )}
                {it.media_path && it.media_kind === 'image' && (
                  <button className="pfx-media" onClick={() => setBox(mediaUrl(it.media_path as string))} aria-label={`Ampliar ${it.title}`}>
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

      {(c.formats.length > 0 || preview) && (
        <section className="pfx-sec">
          <Head kicker="Lo que creo">Hecho para <i>el momento.</i></Head>
          {c.formats.length === 0 && <div className="pfx-empty">Vacío. Se llena en Portafolio, sección Lo que creo.</div>}
          <Reveal>
            <div className="pfx-tags">
              {c.formats.map((f) => (<span key={f}>{f}</span>))}
            </div>
          </Reveal>
        </section>
      )}

      {(c.services.length > 0 || c.packages.length > 0 || preview) && (
        <section id="servicios" className="pfx-sec">
          <Head kicker="Servicios y paquetes">Creemos <i>juntos.</i></Head>
          {c.services.length === 0 && c.packages.length === 0 && <div className="pfx-empty">Vacío. Se llena en Portafolio, secciones Qué hago y Paquetes.</div>}
          {c.services.length > 0 && (
            <Reveal>
              <ul className="pfx-services">
                {c.services.map((s, i) => (<li key={s}><em>{num(i)}</em>{s}</li>))}
              </ul>
            </Reveal>
          )}
          {c.packages.length > 0 && (
            <div className="pfx-packs">
              {c.packages.map((p) => (
                <Reveal key={p.name}>
                  <article className="pfx-pack">
                    <h3>{p.name}</h3>
                    {p.text && <p>{p.text}</p>}
                    {email && <a className="pfx-pill ghost" href={mail(`Cotización: ${p.name}`)}>Pedir cotización</a>}
                  </article>
                </Reveal>
              ))}
            </div>
          )}
        </section>
      )}

      {(c.process.length > 0 || c.faq.length > 0 || preview) && (
        <section id="proceso" className="pfx-sec">
          <Head kicker="Mi proceso">De la idea <i>a la entrega.</i></Head>
          {c.process.length === 0 && <div className="pfx-empty">Vacío. Se llena en Portafolio, sección Proceso.</div>}
          {c.process.length > 0 && (
            <Reveal>
              <ol className="pfx-steps">
                {c.process.map((s, i) => (<li key={s}><span aria-hidden="true">▸</span><em>{num(i)}</em><b>{s}</b></li>))}
              </ol>
            </Reveal>
          )}
          {(c.faq.length > 0 || preview) && (
            <Reveal className="pfx-faq">
              <h3>Preguntas frecuentes</h3>
              {c.faq.length === 0 && <div className="pfx-empty">Vacío. Se llena en Portafolio, sección Preguntas frecuentes.</div>}
              {c.faq.map((f) => (
                <details key={f.q}>
                  <summary>{f.q}<span aria-hidden="true" /></summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </Reveal>
          )}
        </section>
      )}

      {(settings?.bio || preview) && (
        <section id="sobre-mi" className="pfx-sec pfx-about-wrap">
          <Reveal>
            <p className="pfx-kick">Sobre mí</p>
            <h2>Hola, soy <i>{first || 'Dailin'}.</i></h2>
            {settings?.bio ? <p className="pfx-about">{settings.bio}</p> : <div className="pfx-empty">Vacío. Se llena en Portafolio, sección Sobre mí.</div>}
          </Reveal>
        </section>
      )}

      <Reveal>
        <section className="pfx-contact" id="contacto">
          <p className="pfx-kick">Colaboraciones</p>
          <h2>Tu próxima idea.<i>Mi toque creativo.</i></h2>
          <p>¿Tienes un brief o una idea? Me encantaría escucharla.</p>
          <InquiryForm />
          {email && (
            <p className="pfx-alt">
              ¿Prefieres correo? <a className="mail" href={mail('Hablemos')}>{email}</a>{' '}
              <button type="button" className="pfx-link" onClick={() => void copy()}>{copied ? 'Copiado' : 'Copiar'}</button>
            </p>
          )}
          {(ig || tt) && (
            <div className="soc">
              {ig && <a href={`https://instagram.com/${ig}`} target="_blank" rel="noreferrer">Instagram</a>}
              {tt && <a href={`https://tiktok.com/@${tt}`} target="_blank" rel="noreferrer">TikTok</a>}
            </div>
          )}
        </section>
      </Reveal>

      <footer className="pfx-foot">
        <span>Dailin <i>Creates</i> UGC</span>
        <span>Creadora independiente</span>
        <span><a href="#inicio">Volver arriba</a> · <Link to="/centro">Entrar</Link></span>
      </footer>

      {box && (
        <button className="pfx-box" onClick={() => setBox(null)} aria-label="Cerrar">
          <img src={box} alt="" />
        </button>
      )}
    </div>
  );
}
