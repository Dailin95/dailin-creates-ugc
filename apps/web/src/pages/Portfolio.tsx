import { InquiryForm } from '../components/InquiryForm';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { AI_TAG, collectionOf, aboutPhotoUrl, EMPTY_CONTENT, handle, localize, mediaUrl, readContent, type Content, type Socials } from '../lib/portfolio';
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

/** Portada de un video del sitio: mismo nombre en .webp. Los subidos a Storage usan su primer cuadro. */
const coverOf = (i: Item) => (i.media_path?.startsWith('site/') ? mediaUrl(i.media_path.replace(/\.mp4$/, '.webp')) : '');
const CAT_EN: Record<string, string> = { 'Skincare y belleza': 'Skincare & beauty', 'Tech y apps': 'Tech & apps', 'Estilo de vida': 'Lifestyle', Temporada: 'Seasonal' };
type Lang = 'es' | 'en';
const L = {
  es: { soon1: 'Muy', soon2: 'pronto.', soonP: 'Este portafolio se está preparando.', prev: 'Vista previa', pub: 'publicado', unpub: 'aún NO publicado', back: '← Volver al editor', work: 'Trabajo', services: 'Servicios', process: 'Proceso', about: 'Sobre mí', talk: 'Hablemos', kickerDefault: 'UGC y dirección creativa', see: 'Mira mi trabajo', note1: 'UGC', note2: 'que', note3: 'conecta', chip2: 'Contenido', chip3: 'Storytelling', portrait: 'Retrato de', specs: 'Especialidades', editK: 'La edición creativa', editH1: 'Hecha para', editH2: 'conectar.', libK: 'Biblioteca', ai: 'Concepto creado con IA', play: 'Reproducir', libS: 'Conceptos creativos dirigidos por mí.', libH1: 'Historias', libH2: 'en movimiento.', all: 'Todo', videos: 'Videos', photos: 'Fotos', emptyPub: 'Pronto publicaré mis primeras muestras.', enlarge: 'Ampliar', createK: 'Lo que creo', createH1: 'Hecho para', createH2: 'el momento.', servK: 'Servicios y paquetes', servH1: 'Creemos', servH2: 'juntos.', quote: 'Pedir cotización', quoteSubj: 'Cotización', procK: 'Mi proceso', procH1: 'De la idea', procH2: 'a la entrega.', faq: 'Preguntas frecuentes', hi: 'Hola, soy', collabK: 'Colaboraciones', collabH1: 'Tu próxima idea.', collabH2: 'Mi toque creativo.', collabP: '¿Tienes un brief o una idea? Me encantaría escucharla.', preferMail: '¿Prefieres correo?', copy: 'Copiar', copied: 'Copiado', footRole: 'Creadora independiente', top: 'Volver arriba', close: 'Cerrar' },
  en: { soon1: 'Coming', soon2: 'soon.', soonP: 'This portfolio is being prepared.', prev: 'Preview', pub: 'published', unpub: 'NOT published yet', back: '← Back to editor', work: 'Work', services: 'Services', process: 'Process', about: 'About', talk: "Let's talk", kickerDefault: 'UGC & creative direction', see: 'Explore my work', note1: 'UGC', note2: 'that', note3: 'connects', chip2: 'Content Creation', chip3: 'Brand Storytelling', portrait: 'Portrait of', specs: 'Specialties', editK: 'Creative edit', editH1: 'Made to', editH2: 'connect.', libK: 'Library', ai: 'AI-created concept', play: 'Play', libS: 'Creative concepts directed by me.', libH1: 'Stories', libH2: 'in motion.', all: 'All', videos: 'Videos', photos: 'Photos', emptyPub: 'My first samples are coming soon.', enlarge: 'Enlarge', createK: 'What I create', createH1: 'Made for', createH2: 'the moment.', servK: 'Services & packages', servH1: "Let's create", servH2: 'together.', quote: 'Request a quote', quoteSubj: 'Quote', procK: 'My process', procH1: 'From idea', procH2: 'to delivery.', faq: 'FAQ', hi: "Hi, I'm", collabK: 'Collaborations', collabH1: 'Your next idea.', collabH2: 'My creative touch.', collabP: 'Have a brief or an idea? I’d love to hear it.', preferMail: 'Prefer email?', copy: 'Copy', copied: 'Copied', footRole: 'Independent creator', top: 'Back to top', close: 'Close' }
} as const;

function startLang(q: string | null): Lang {
  if (q === 'en' || q === 'es') return q;
  try {
    const saved = localStorage.getItem('dc-pf-lang');
    if (saved === 'en' || saved === 'es') return saved;
  } catch { /* sin almacenamiento */ }
  return typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en';
}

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
  const [clip, setClip] = useState<Item | null>(null);
  const [copied, setCopied] = useState(false);
  const [lang, setLangRaw] = useState<Lang>(() => startLang(params.get('lang')));
  const t = L[lang];
  function setLang(l: Lang) {
    setLangRaw(l);
    setCat('Todo');
    try { localStorage.setItem('dc-pf-lang', l); } catch { /* sin almacenamiento */ }
  }
  // La app instalable es solo del Centro: la página pública no la ofrece.
  useEffect(() => {
    if (!forcePreview) document.querySelector('link[rel="manifest"]')?.remove();
  }, [forcePreview]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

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

  useEffect(() => {
    if (!clip) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setClip(null);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [clip]);

  const base: Content = useMemo(() => (settings ? readContent(settings.sections) : EMPTY_CONTENT), [settings]);
  const c = useMemo(() => localize(base, settings?.headline ?? null, settings?.bio ?? null, lang), [base, settings, lang]);
  const cats = useMemo(() => ['Todo', ...Array.from(new Set(items.map((i) => i.category).filter((x): x is string => !!x)))], [items]);
  const hasVideo = items.some((i) => i.media_kind === 'video');
  const hasImage = items.some((i) => i.media_kind === 'image');
  // «La edición creativa»: la primera foto de cada categoría, hasta 3. Tocarla filtra el trabajo.
  const picks = cats.slice(1).map((k) => items.find((i) => i.category === k && i.media_kind === 'image' && i.media_path)).filter((i): i is Item => !!i).slice(0, 3);
  const catName = (k: string) => (lang === 'en' ? CAT_EN[k] ?? c.specialties[base.specialties.indexOf(k)] ?? k : k);
  const shown = items.filter((i) => (cat === 'Todo' || i.category === cat) && (kind === 'all' || i.media_kind === kind));
  // Una foto titulada «Colección — toma» se agrupa con las demás de su colección.
  const colName = (i: Item) => (i.media_path ? collectionOf(i) : '');
  const groups = Array.from(new Set(shown.map(colName).filter(Boolean))).map((n) => ({ name: n, items: shown.filter((i) => colName(i) === n) }));
  const vids = shown.filter((i) => i.media_kind === 'video' && i.media_path);
  const singles = shown.filter((i) => !colName(i) && !vids.includes(i));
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
          <h1>{t.soon1} <i>{t.soon2}</i></h1>
          <p>{t.soonP}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pfx" id="inicio">
      {preview && (
        <div className="pfx-prev">
          {t.prev}: {settings?.is_published ? t.pub : t.unpub}
          {forcePreview && <> · <Link to="/centro/portafolio">{t.back}</Link></>}
        </div>
      )}
      <header className="pfx-nav">
        <a className="pfx-brand" href="#inicio" aria-label="Dailin Creates UGC">
          <svg className="pfx-mark" viewBox="0 0 64 44" aria-hidden="true">
            <rect x="4" y="12" width="40" height="28" rx="7" fill="none" stroke="currentColor" strokeWidth="3" />
            <path d="M20 19.5v13l11-6.5z" fill="currentColor" />
            <path d="M54 2l2.2 5.8L62 10l-5.8 2.2L54 18l-2.2-5.8L46 10l5.8-2.2z" fill="currentColor" />
          </svg>
          <span><b>Dailin</b><small>Creates UGC</small></span>
        </a>
        <nav aria-label="Principal">
          <a href="#trabajo">{t.work}</a>
          <a href="#servicios">{t.services}</a>
          <a href="#proceso">{t.process}</a>
          <a href="#sobre-mi">{t.about}</a>
        </nav>
        <div className="pfx-navr">
          <div className="pfx-lang" role="group" aria-label="Language / Idioma">
            <button type="button" className={lang === 'en' ? 'on' : ''} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
            <span aria-hidden="true">/</span>
            <button type="button" className={lang === 'es' ? 'on' : ''} aria-pressed={lang === 'es'} onClick={() => setLang('es')}>ES</button>
          </div>
          <a className="pfx-talk" href="#contacto">{t.talk}</a>
        </div>
      </header>

      <section className={`pfx-hero${portrait ? ' has-photo' : ''}`}>
        <p className="pfx-kick">{c.kicker || t.kickerDefault}</p>
        <h1>
          <span>{first || 'Dailin'}</span>
          <span>{rest.length > 0 ? rest.join(' ') : 'Creates'}</span>
        </h1>
        {portrait && (
          <figure className="pfx-portrait">
            <img src={portrait} alt={`${t.portrait} ${first || 'Dailin'}`} fetchPriority="high" />
            <figcaption className="pfx-note" aria-hidden="true">{t.note1}<br />{t.note2}<br /><span>{t.note3}</span></figcaption>
          </figure>
        )}
        <div className="pfx-chips" aria-label={t.specs}>
          <a className="pfx-chip" href="#trabajo"><b aria-hidden="true">▣</b>UGC</a>
          <a className="pfx-chip" href="#trabajo"><b aria-hidden="true">✦</b>{t.chip2}</a>
          <a className="pfx-chip" href="#servicios"><b aria-hidden="true">≋</b>{t.chip3}</a>
        </div>
        <a className="pfx-explore" href="#trabajo">{t.see} <span aria-hidden="true">↓</span></a>
        {(ig || tt) && (
          <div className="pfx-socials">
            {ig && (
              <a href={`https://instagram.com/${ig}`} target="_blank" rel="noreferrer" aria-label="Instagram">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none" /></svg>
              </a>
            )}
            {tt && (
              <a href={`https://tiktok.com/@${tt}`} target="_blank" rel="noreferrer" aria-label="TikTok">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 3v12a5 5 0 1 1-5-5h1m4-7c0 4 2 6 6 6" /></svg>
              </a>
            )}
          </div>
        )}
        {email && <a className="pfx-hmail" href={mail(t.talk)}>{email}</a>}
        <svg className="pfx-torn" viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 26 C 60 10, 110 34, 170 22 S 280 6, 340 24 S 440 40, 520 22 S 640 8, 700 26 S 820 42, 900 24 S 1020 6, 1080 24 S 1160 36, 1200 20 L1200 60 L0 60 Z" fill="#F9F7F2" />
        </svg>
      </section>

      {picks.length > 1 && (
        <section className="pfx-sec pfx-picks">
          <Head kicker={t.editK}>
            {t.editH1} <i>{t.editH2}</i>
          </Head>
          <Reveal className="pfx-pick-row">
            {picks.map((i) => (
              <a key={i.id} className="pfx-pick" href="#trabajo" onClick={() => { setKind('all'); setCat(i.category as string); }}>
                <img src={mediaUrl(i.media_path as string)} alt="" loading="lazy" />
                <strong>{catName(i.category as string)}</strong>
              </a>
            ))}
          </Reveal>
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
        <Head kicker={t.libK} sub={t.libS}>
          {t.libH1} <i>{t.libH2}</i>
        </Head>
        {hasVideo && hasImage && (
          <div className="pfx-filter">
            {([['all', t.all], ['video', t.videos], ['image', t.photos]] as const).map(([k, l]) => (
              <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{l}</button>
            ))}
          </div>
        )}
        {cats.length > 2 && (
          <div className="pfx-filter">
            {cats.map((x) => (
              <button key={x} className={x === cat ? 'on' : ''} onClick={() => setCat(x)}>{x === 'Todo' ? t.all : catName(x)}</button>
            ))}
          </div>
        )}
        {ready && items.length === 0 && (
          <div className="pfx-empty">{preview ? 'Aquí irán tus muestras. Súbelas en Portafolio, sección Muestras.' : t.emptyPub}</div>
        )}
        {vids.length > 0 && (
          <Reveal>
            <div className="pfx-row pfx-phones" tabIndex={0} role="group" aria-label={t.videos}>
              {vids.map((it) => {
                const src = mediaUrl(it.media_path as string);
                const cover = coverOf(it);
                return (
                  <button key={it.id} className="pfx-phone" onClick={() => setClip(it)} aria-label={`${t.play} ${it.title}`}>
                    <span className="pfx-screen">
                      {cover ? <img src={cover} alt="" loading="lazy" /> : <video src={`${src}#t=0.1`} muted playsInline preload="metadata" />}
                      <span className="pfx-play" aria-hidden="true" />
                    </span>
                    <b>{it.title}</b>
                    {it.description && <small>{it.description === AI_TAG ? t.ai : it.description}</small>}
                  </button>
                );
              })}
            </div>
          </Reveal>
        )}
        {singles.length > 0 && (
        <div className="pfx-grid">
          {singles.map((it) => (
            <Reveal key={it.id}>
              <article className="pfx-work">
                {it.media_path && it.media_kind === 'image' && (
                  <button className="pfx-media" onClick={() => setBox(mediaUrl(it.media_path as string))} aria-label={`${t.enlarge} ${it.title}`}>
                    <img src={mediaUrl(it.media_path)} alt={it.title} loading="lazy" />
                  </button>
                )}
                <div className="cap">
                  <b>{it.title}</b>
                  {(it.brand_name || it.category) && <span>{[it.brand_name, it.category].filter(Boolean).join(' · ')}</span>}
                  {it.description && <p>{it.description === AI_TAG ? t.ai : it.description}</p>}
                </div>
              </article>
            </Reveal>
          ))}
        </div>
        )}
        {groups.map((g) => (
          <Reveal key={g.name} className="pfx-col">
            <div className="pfx-col-h">
              <h3>{g.name}</h3>
              <p>{[catName(g.items[0].category ?? ''), g.items.every((i) => i.description === AI_TAG) ? t.ai : ''].filter(Boolean).join(' · ')}</p>
            </div>
            <div className="pfx-row" tabIndex={0} role="group" aria-label={g.name}>
              {g.items.map((it) => (
                <button key={it.id} className="pfx-shot" onClick={() => setBox(mediaUrl(it.media_path as string))} aria-label={`${t.enlarge} ${it.title}`}>
                  <img src={mediaUrl(it.media_path as string)} alt={it.title} loading="lazy" />
                </button>
              ))}
            </div>
          </Reveal>
        ))}
      </section>

      {(c.formats.length > 0 || preview) && (
        <section className="pfx-sec">
          <Head kicker={t.createK}>{t.createH1} <i>{t.createH2}</i></Head>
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
          <Head kicker={t.servK}>{t.servH1} <i>{t.servH2}</i></Head>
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
                    {email && <a className="pfx-pill ghost" href={mail(`${t.quoteSubj}: ${p.name}`)}>{t.quote}</a>}
                  </article>
                </Reveal>
              ))}
            </div>
          )}
        </section>
      )}

      {(c.process.length > 0 || c.faq.length > 0 || preview) && (
        <section id="proceso" className="pfx-sec">
          <Head kicker={t.procK}>{t.procH1} <i>{t.procH2}</i></Head>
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
              <h3>{t.faq}</h3>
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

      {(c.bio || preview) && (
        <section id="sobre-mi" className="pfx-sec pfx-about-wrap">
          <Reveal className="pfx-about-grid">
            <img className="pfx-about-photo" src={aboutPhotoUrl(c.about_photo)} alt={`${t.portrait} ${first || 'Dailin'}`} width={1000} height={1250} loading="lazy" />
            <div>
            <p className="pfx-kick">{t.about}</p>
            <h2>{t.hi} <i>{first || 'Dailin'}.</i></h2>
            {c.bio ? <p className="pfx-about">{c.bio}</p> : <div className="pfx-empty">Vacío. Se llena en Portafolio, sección Sobre mí.</div>}
            </div>
          </Reveal>
        </section>
      )}

      <Reveal>
        <section className="pfx-contact" id="contacto">
          <p className="pfx-kick">{t.collabK}</p>
          <h2>{t.collabH1}<i>{t.collabH2}</i></h2>
          <p>{t.collabP}</p>
          <InquiryForm lang={lang} />
          {email && (
            <p className="pfx-alt">
              {t.preferMail} <a className="mail" href={mail(t.talk)}>{email}</a>{' '}
              <button type="button" className="pfx-link" onClick={() => void copy()}>{copied ? t.copied : t.copy}</button>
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
        <span>{t.footRole}</span>
        <span><a href="#inicio">{t.top}</a></span>
      </footer>

      {clip && (
        <div className="pfx-box" role="dialog" aria-modal="true" aria-label={clip.title} onClick={() => setClip(null)}>
          <div className="pfx-phone big" onClick={(e) => e.stopPropagation()}>
            <span className="pfx-screen">
              <video
                src={mediaUrl(clip.media_path as string)}
                poster={coverOf(clip) || undefined}
                controls
                playsInline
                autoPlay
              />
            </span>
          </div>
          <button type="button" className="pfx-x" autoFocus onClick={() => setClip(null)} aria-label={t.close}>×</button>
        </div>
      )}

      {box && (
        <button className="pfx-box" onClick={() => setBox(null)} aria-label={t.close}>
          <img src={box} alt="" />
        </button>
      )}
    </div>
  );
}
