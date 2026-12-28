import { SALE } from '../lib/edicion';
import { me } from '../lib/yo';
import { InquiryForm } from '../components/InquiryForm';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { AI_BRAND_TAG, OWN_TAG, isAi, areaOf, shotOf, collectionOf, aboutPhotoUrl, EMPTY_CONTENT, handle, localize, mediaUrl, readContent, webUrl, type Content, type Socials } from '../lib/portfolio';
import { saveLang, startLang, textsFor, type Lang } from '../lib/portfolioText';
import { PAGE_LOOK, keepLook, lastLook, onColor, type Block, typeVars } from '../lib/site';
import { setIcon } from '../lib/favicon';
import { PfHero } from '../components/PfHero';
import { Band } from '../components/Band';
import { editTags } from '../lib/tagdrag';
import { PfFooter } from '../components/PfFooter';
import { DemoFlow } from '../components/DemoFlow';
import { OrbitIcons } from '../components/OrbitIcons';
import { magnetize } from '../lib/magnet';
import { startVisit, track, watchPage } from '../lib/visitas';
import { fullDraft, formToRow, type DraftForm } from '../lib/draft';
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
  title_en: string | null;
  description: string | null;
  brand_name: string | null;
  category: string | null;
  media_path: string | null;
  media_kind: 'video' | 'image' | null;
};

/** Portada de un video del sitio: mismo nombre en .webp. Los subidos a Storage usan su primer cuadro. */
const coverOf = (i: Item) => (i.media_path?.startsWith('site/') ? mediaUrl(i.media_path.replace(/\.mp4$/, '.webp')) : '');
const CAT_EN: Record<string, string> = { 'Skincare y belleza': 'Skincare & beauty', 'Tech y apps': 'Tech & apps', 'Estilo de vida': 'Lifestyle', Temporada: 'Seasonal', Perfumes: 'Fragrance', 'Serie animada en producción': 'Animated series in production' };
const num = (i: number) => String(i + 1).padStart(2, '0');

function Reveal({ children, className = '' }: { children: ReactNode; className?: string }) {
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

function Head({ kicker, children, sub }: { kicker: string; children: ReactNode; sub?: string }) {
  return (
    <Reveal className="pfx-head">
      {kicker && <p className="pfx-kick">{kicker}</p>}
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
  // Abierta desde el editor para poner mini tags (un marco del mismo sitio, con su sesión).
  const tagging = params.get('edit') === 'tags' && window.parent !== window;
  const [sel, setSel] = useState('');
  const [allItems, setItems] = useState<Item[]>([]);
  const [ready, setReady] = useState(false);
  const [preview, setPreview] = useState(false);
  const [cat, setCat] = useState('Todo');
  const [more, setMore] = useState(false);
  const [box, setBox] = useState<string | null>(null);
  /** Paquete elegido con «Pedir cotización»; va con la solicitud del formulario. */
  const [pack, setPack] = useState('');
  const [clip, setClip] = useState<Item | null>(null);
  const [copied, setCopied] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const [lang, setLangRaw] = useState<Lang>(() => startLang(params.get('lang')));
  function setLang(l: Lang) {
    setLangRaw(l);
    setCat('Todo');
    saveLang(l);
  }
  // La app instalable es solo del Centro: la página pública no la ofrece.
  useEffect(() => {
    if (forcePreview) return;
    setIcon('portafolio');
    document.querySelector('link[rel="manifest"]')?.remove();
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
      let iq = supabase.from('portfolio_items').select('id,title,title_en,description,brand_name,category,media_path,media_kind').order('sort_order');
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
        if (content && Object.keys(content).length) st = { ...(st ?? { is_published: false }), ...formToRow(fullDraft(content)) } as Settings;
      }
      setSettings(st);
      setItems((i.data as Item[] | null) ?? []);
      setReady(true);
    })();
  }, [wantsPreview]);

  const live = ready && !!settings;
  const editing = live && preview && tagging;
  useEffect(() => (editing && page.current ? editTags(page.current, (form, id) => {
    setSettings((st) => ({ ...(st ?? { is_published: false }), ...formToRow(fullDraft(form)) }) as Settings);
    setSel(id);
  }) : undefined), [editing]);
  // Ya en su lugar nuevo: se quita el empujón del arrastre.
  useLayoutEffect(() => {
    if (editing) page.current?.querySelectorAll<HTMLElement>('.pfx-band .pfx-tag').forEach((e) => { e.style.translate = ''; });
  }, [editing, settings]);
  useEffect(() => (live && !tagging && page.current ? magnetize(page.current) : undefined), [live, tagging]);
  // Visitas: solo la página pública, nunca la vista previa. Ver lib/visitas.ts.
  const counting = live && !wantsPreview;
  const firstLang = useRef(lang);
  useEffect(() => {
    if (!counting) return;
    let stop: (() => void) | undefined;
    let gone = false;
    void startVisit(firstLang.current).then((ok) => {
      if (ok && !gone && page.current) stop = watchPage(page.current);
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, [counting]);
  useEffect(() => {
    if (clip) track('video', clip.title);
  }, [clip]);
  useEffect(() => {
    const it = box && allItems.find((i) => i.media_path && mediaUrl(i.media_path) === box);
    if (it) track('foto', it.title);
  }, [box, allItems]);
  // Un enlace a una sección (desde el pie o desde Legal) espera a que la página tenga su contenido.
  const { hash } = useLocation();
  useEffect(() => {
    if (live && hash.length > 1) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [live, hash]);

  useEffect(() => {
    if (!clip) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setClip(null);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [clip]);

  const base: Content = useMemo(() => (settings ? readContent(settings.sections) : EMPTY_CONTENT), [settings]);
  const c = useMemo(() => localize(base, settings?.headline ?? null, settings?.bio ?? null, lang), [base, settings, lang]);
  const foot = c.hero.style === 'estante' ? PAGE_LOOK.estante.foot : c.hero.bg;
  // La próxima visita espera ya con los colores publicados (no con los del borrador).
  useEffect(() => {
    if (live && !preview) keepLook({ bg: c.hero.bg, accent: c.site.accent, foot, shelf: c.hero.style === 'estante' });
  }, [live, preview, c, foot]);
  const t = useMemo(() => textsFor(base.site, lang), [base, lang]);
  const projects = useMemo(() => c.projects.filter((p) => !p.hidden && p.name.trim() && webUrl(p.url)), [c]);
  // Las fotos cuya colección se llama igual que un demo son sus posts: salen con los demos y no en las campañas.
  const [items, demoPosts] = useMemo(() => {
    const names = new Set(projects.map((p) => p.name.trim()));
    const isPost = (i: Item) => !!i.media_path && names.has(collectionOf(i));
    return [allItems.filter((i) => !isPost(i)), allItems.filter(isPost)];
  }, [allItems, projects]);
  useEffect(() => {
    if (settings?.display_name) document.title = `${settings.display_name}${c.headline ? ' · ' + c.headline : ''}`;
  }, [settings, c]);
  const cats = useMemo(() => ['Todo', ...Array.from(new Set(items.filter((i) => areaOf(i) === 'campaigns').map((i) => i.category).filter((x): x is string => !!x)))], [items]);
  const hasImage = items.some((i) => i.media_kind === 'image' && areaOf(i) === 'campaigns');
  // «La edición creativa»: la primera foto de cada categoría, hasta 3. Tocarla filtra el trabajo. Sin marcas reales: ahí no cabe su aviso.
  const picks = cats.slice(1).map((k) => items.find((i) => i.category === k && areaOf(i) === 'campaigns' && i.media_path && i.description !== AI_BRAND_TAG)).filter((i): i is Item => !!i).slice(0, 3);
  const catName = (k: string) => (lang === 'en' ? CAT_EN[k] ?? c.specialties[base.specialties.indexOf(k)] ?? k : k);
  /** Título en el idioma elegido; en fotos de colección solo se traduce la toma. */
  const titleFor = (i: Item) => {
    if (lang === 'es' || !i.title_en?.trim()) return i.title;
    const col = collectionOf(i);
    return col ? `${col} — ${i.title_en}` : i.title_en;
  };
  const shown = items.filter((i) => areaOf(i) === 'campaigns' && (cat === 'Todo' || i.category === cat));
  // Una foto titulada «Colección — toma» se agrupa con las demás de su colección.
  const colName = (i: Item) => (i.media_path ? collectionOf(i) : '');
  const byCol = (xs: Item[]) => Array.from(new Set(xs.map(colName).filter(Boolean))).map((n) => ({ name: n, items: xs.filter((i) => colName(i) === n) }));
  const groups = byCol(shown);
  // Sin filtro se ve una colección por categoría (hasta 3); el resto abre con «Ver más».
  const lead = groups.filter((g, i) => groups.findIndex((x) => x.items[0].category === g.items[0].category) === i).slice(0, 3);
  const canFold = cat === 'Todo' && groups.length > lead.length;
  const shownGroups = canFold && !more ? lead : canFold ? [...lead, ...groups.filter((g) => !lead.includes(g))] : groups;
  const vidsOf = (a: 'ugc' | 'tech' | 'ai') => items.filter((i) => i.media_kind === 'video' && i.media_path && areaOf(i) === a);
  const [ugcVids, techVids, aiVids] = [vidsOf('ugc'), vidsOf('tech'), vidsOf('ai')];
  const aiPhotos = items.filter((i) => i.media_kind === 'image' && i.media_path && areaOf(i) === 'ai');
  const singles = shown.filter((i) => !colName(i));
  const ig = handle(settings?.socials?.instagram);
  const tt = handle(settings?.socials?.tiktok);
  const email = settings?.contact_email ?? '';
  const name = (settings?.display_name ?? '').replace(/\s+UGC$/i, '').trim();
  const [first, ...rest] = name.split(' ');
  const portrait = c.portrait ? mediaUrl(c.portrait) : '';
  const allAi = projects.length > 0 && projects.every((p) => p.ai);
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

  // Mientras llega lo publicado: solo el color de la portada, sin textos ni secciones de relleno que luego cambian.
  if (!ready) {
    const w = lastLook();
    return (
      <div className="pfx" aria-busy="true">
        <div className={`pfx-hero pfx-wait${w.shelf ? ' shelf' : ''}`} style={{ '--hb': w.bg } as CSSProperties} />
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="pfx">
        <div className="pfx-soon">
          <h1>{t.soon1} <i>{t.soon2}</i></h1>
          <p>{t.soonP}</p>
        </div>
      </div>
    );
  }

  /** Aviso de IA de una pieza o colección; si sale una marca real, dice además que no hay afiliación. */
  const aiText = (xs: Item[]) => (!xs.every((i) => isAi(i.description)) ? '' : xs.some((i) => i.description === AI_BRAND_TAG) ? t.aiBrand : t.ai);
  /** Fila de videos en marco de teléfono. */
  const phones = (list: Item[]) => (
    <Reveal>
      <div className="pfx-row pfx-phones" tabIndex={0} role="group" aria-label={t.videos}>
        {list.map((it) => {
          const src = mediaUrl(it.media_path as string);
          const cover = coverOf(it);
          return (
            <button key={it.id} className="pfx-phone" onClick={() => setClip(it)} aria-label={`${t.play} ${titleFor(it)}`}>
              <span className="pfx-screen">
                {cover ? <img src={cover} alt="" loading="lazy" /> : <video src={`${src}#t=0.1`} muted playsInline preload="metadata" />}
                <span className="pfx-play" aria-hidden="true" />
              </span>
              <b>{titleFor(it)}</b>
              {it.description && <small>{isAi(it.description) ? aiText([it]) : it.description === OWN_TAG && lang === 'en' ? 'Self-made sample, not sponsored' : it.description}</small>}
            </button>
          );
        })}
      </div>
    </Reveal>
  );
  /** El video de un capítulo se llama igual que su portada. */
  const chapter = (i: Item) => aiVids.find((v) => v.title === i.title);
  const looseAi = aiVids.filter((v) => !aiPhotos.some((p) => p.title === v.title));
  /** Capítulos de una serie: portada, número y nombre. Con video se abre al tocar; sin video dice «Próximamente». */
  const series = (g: { name: string; items: Item[] }) => (
    <Reveal key={g.name} className="pfx-col">
      <div className="pfx-col-h">
        <h3>{g.name}</h3>
        {aiText(g.items) && <p>{aiText(g.items)}</p>}
      </div>
      <ol className="pfx-eps" tabIndex={0} aria-label={g.name}>
        {g.items.map((it, i) => {
          const video = chapter(it);
          return (
          <li key={it.id}>
            <img src={mediaUrl(it.media_path as string)} alt="" width={900} height={1600} loading="lazy" />
            <em>{video ? t.epSee : t.epSoon}</em>
            {video && <button type="button" className="pfx-ep-go" aria-label={`${t.play} ${titleFor(it)}`} onClick={() => setClip(video)}><span className="pfx-play" aria-hidden="true" /></button>}
            <div><small>{t.ep} {i + 1}</small><b>{(lang === 'en' && it.title_en?.trim()) || shotOf(it)}</b></div>
          </li>
          );
        })}
      </ol>
    </Reveal>
  );
  /** Fila de fotos de una colección. */
  const colRow = (g: { name: string; items: Item[] }) => (
    <Reveal key={g.name} className="pfx-col">
      <div className="pfx-col-h">
        <h3>{g.name}</h3>
        {aiText(g.items) && <p>{aiText(g.items)}</p>}
      </div>
      <div className="pfx-row" tabIndex={0} role="group" aria-label={g.name}>
        {g.items.map((it) => (
          <button key={it.id} className="pfx-shot" onClick={() => setBox(mediaUrl(it.media_path as string))} aria-label={`${t.enlarge} ${titleFor(it)}`}>
            <img src={mediaUrl(it.media_path as string)} alt={titleFor(it)} loading="lazy" />
          </button>
        ))}
      </div>
    </Reveal>
  );
  // Índice: solo las áreas con contenido, en el orden de la página.
  const cover = (i?: Item) => (!i?.media_path ? '' : i.media_kind === 'image' ? mediaUrl(i.media_path) : coverOf(i));
  const areaInfo: Partial<Record<Block, { href: string; name: string; text: string; img: string } | false>> = {
    work: ugcVids.length > 0 && { href: '#ugc', name: `${t.libH1} ${t.libH2}`, text: t.libK, img: cover(ugcVids[0]) },
    tech: techVids.length > 0 && { href: '#tech', name: `${t.techH1} ${t.techH2}`, text: t.techK, img: cover(techVids[0]) },
    photos: hasImage && { href: '#fotos', name: `${t.photoH1} ${t.photoH2}`, text: t.photoK, img: cover(items.find((i) => i.media_kind === 'image' && areaOf(i) === 'campaigns')) },
    web: projects.length > 0 && { href: '#web', name: `${t.webH1} ${t.webH2}`, text: t.webK, img: projects[0].cover ? mediaUrl(projects[0].cover) : '' },
    ai: (aiVids.length > 0 || aiPhotos.length > 0) && { href: '#ia', name: `${t.aiH1} ${t.aiH2}`, text: t.aiK, img: cover(aiPhotos[0] ?? aiVids[0]) }
  };
  const order = c.site.order.filter((b) => !c.site.hide.includes(b));
  const areas = order.flatMap((b) => areaInfo[b] || []);
  const firstWork = order.find((b) => b === 'areas' || b in areaInfo);

  const blocks: Record<Block, ReactNode> = {
    picks: (
      picks.length > 1 && (
        <section className="pfx-sec pfx-picks">
          <Head kicker={t.editK}>
            {t.editH1} <i>{t.editH2}</i>
          </Head>
          <Reveal className="pfx-pick-row">
            {picks.map((i) => (
              <a key={i.id} className="pfx-pick" href="#fotos" onClick={() => setCat(i.category as string)}>
                <img src={mediaUrl(i.media_path as string)} alt="" loading="lazy" />
                <strong>{catName(i.category as string)}</strong>
              </a>
            ))}
          </Reveal>
        </section>
      )
    ),
    marquee: (
      <section className="pfx-sec pfx-glance">
        <Reveal>
          <dl>
            {c.specialties.length > 0 && (
              <div>
                <dt>{t.glNiche}</dt>
                {c.specialties.slice(0, 4).map((s) => <dd key={s}>{s}</dd>)}
              </div>
            )}
            <div><dt>{t.glLangK}</dt>{t.glLang.split('+').map((x) => x.trim()).filter(Boolean).map((x) => <dd key={x}>{x}</dd>)}</div>
            <div><dt>{t.glGetK}</dt><dd>{t.glGet}</dd>{t.glGetS && <dd className="s">{t.glGetS}</dd>}</div>
            {!c.site.hide.includes('contact') && <div className="go"><dt>{t.glGoK}</dt><dd><a href="#contacto">{t.glGo} <span aria-hidden="true">→</span></a></dd></div>}
          </dl>
        </Reveal>
      </section>
    ),
    areas: (
      areas.length > 1 ? (
        <section className="pfx-sec">
          <Head kicker={t.areasK}>{t.areasH1} <i>{t.areasH2}</i></Head>
          <Reveal>
            <ul className="pfx-areas">
              {areas.map((a) => (
                <li key={a.href}>
                  <a href={a.href}>
                    {a.img && <img src={a.img} alt="" width={120} height={150} loading="lazy" />}
                    <span><b>{a.name}</b>{a.text && <small>{a.text}</small>}</span>
                    <i aria-hidden="true">↓</i>
                  </a>
                </li>
              ))}
            </ul>
          </Reveal>
        </section>
      ) : ready && areas.length === 0 && (
        <section className="pfx-sec"><div className="pfx-empty">{preview ? 'Aquí irán tus muestras. Súbelas en Portafolio, sección Fotos.' : t.emptyPub}</div></section>
      )
    ),
    work: (
      (ugcVids.length > 0 || preview) && (
        <section id="ugc" className="pfx-sec">
          <Head kicker={t.libK} sub={t.libS}>{t.libH1} <i>{t.libH2}</i></Head>
          {ugcVids.length > 0 ? phones(ugcVids) : <div className="pfx-empty">Vacía: el público no la ve. Agrega un video desde Videos terminados.</div>}
        </section>
      )
    ),
    tech: (
      (techVids.length > 0 || preview) && (
        <section id="tech" className="pfx-sec">
          <Head kicker={t.techK} sub={t.techS}>{t.techH1} <i>{t.techH2}</i></Head>
          {techVids.length > 0 ? phones(techVids) : <div className="pfx-empty">Vacía: el público no la ve. Agrega un video con la categoría «Tech y apps».</div>}
        </section>
      )
    ),
    ai: (
      (aiVids.length > 0 || aiPhotos.length > 0) && (
        <section id="ia" className="pfx-sec">
          <Head kicker={t.aiK} sub={t.aiS}>{t.aiH1} <i>{t.aiH2}</i></Head>
          {byCol(aiPhotos).map((g) => series(g))}
          {looseAi.length > 0 && phones(looseAi)}
        </section>
      )
    ),
    web: (
      projects.length > 0 && (
        <section id="web" className="pfx-sec">
          <Head kicker={t.webK} sub={t.webS}>{t.webH1} <i>{t.webH2}</i></Head>
          <Reveal>
            <DemoFlow
              lang={lang}
              newTab={t.newTab}
              demos={projects.map((p) => ({
                key: p.name + p.url,
                name: p.name,
                type: (lang === 'en' && p.type_en) || p.type || p.type_en,
                text: (lang === 'en' && p.text_en.trim()) || p.text.trim() || p.text_en.trim(),
                note: p.ai && !allAi ? t.webAi : '',
                url: webUrl(p.url),
                cover: p.cover ? mediaUrl(p.cover) : '',
                label: p.button || 'Explore Live Demo'
              }))}
            />
          </Reveal>
          {byCol(demoPosts).map((g) => (
            <Reveal key={g.name} className="pfx-posts">
              <h3>{g.name} <i>{t.webPosts}</i></h3>
              <div className="pfx-row" tabIndex={0} role="group" aria-label={`${g.name}: ${t.webPosts}`}>
                {g.items.map((it) => (
                  <button key={it.id} className="pfx-shot" onClick={() => setBox(mediaUrl(it.media_path as string))} aria-label={`${t.enlarge} ${titleFor(it)}`}>
                    <img src={mediaUrl(it.media_path as string)} alt={titleFor(it)} width={1080} height={1350} loading="lazy" />
                  </button>
                ))}
              </div>
            </Reveal>
          ))}
          {allAi && <p className="pfx-web-note">{t.webAis}</p>}
        </section>
      )
    ),
    photos: (
      hasImage && (
        <section id="fotos" className="pfx-sec">
          <Head kicker={t.photoK}>
            {t.photoH1} <i>{t.photoH2}</i>
          </Head>
        {cats.length > 2 && (more || cat !== 'Todo') && (
          <div className="pfx-filter">
            {cats.map((x) => (
              <button key={x} className={x === cat ? 'on' : ''} onClick={() => setCat(x)}>{x === 'Todo' ? t.all : catName(x)}</button>
            ))}
          </div>
        )}
        {singles.length > 0 && (
        <div className="pfx-grid">
          {singles.map((it) => (
            <Reveal key={it.id}>
              <article className="pfx-work">
                {it.media_path && it.media_kind === 'image' && (
                  <button className="pfx-media" onClick={() => setBox(mediaUrl(it.media_path as string))} aria-label={`${t.enlarge} ${titleFor(it)}`}>
                    <img src={mediaUrl(it.media_path)} alt={titleFor(it)} loading="lazy" />
                  </button>
                )}
                <div className="cap">
                  <b>{titleFor(it)}</b>
                  {(it.brand_name || it.category) && <span>{[it.brand_name, it.category].filter(Boolean).join(' · ')}</span>}
                  {it.description && <p>{isAi(it.description) ? aiText([it]) : it.description}</p>}
                </div>
              </article>
            </Reveal>
          ))}
        </div>
        )}
        {shownGroups.map((g) => colRow(g))}
        {canFold && (
          <div className="pfx-more">
            <button type="button" className="pfx-pill ghost" data-mag="" aria-expanded={more} onClick={() => { if (more) document.getElementById('fotos')?.scrollIntoView(); setMore(!more); }}><span data-mag-in="">{more ? t.seeLess : t.seeMore}</span></button>
          </div>
        )}
        </section>
      )
    ),
    create: (
      (c.formats.length > 0 || preview) && (
        <section className="pfx-sec">
          <Head kicker={t.createK}>{t.createH1} <i>{t.createH2}</i></Head>
          {c.formats.length === 0 && <div className="pfx-empty">Vacío. Se llena en Portafolio, sección Lo que creo.</div>}
          <Reveal>
            <div className="pfx-tags">
              {c.formats.map((f) => (<span key={f}>{f}</span>))}
            </div>
          </Reveal>
        </section>
      )
    ),
    services: (
      (c.services.length > 0 || c.packages.length > 0 || preview) && (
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
                    {p.price && <strong className="pfx-price">{p.price}</strong>}
                    {p.text && <p>{p.text}</p>}
                    {c.site.hide.includes('contact')
                      ? email && <a className="pfx-pill ghost" data-mag="" href={mail(`${t.quoteSubj}: ${p.name}`)}><span data-mag-in="">{t.quote}</span></a>
                      : <a className="pfx-pill ghost" data-mag="" href="#contacto" onClick={() => setPack(p.name)}><span data-mag-in="">{t.quote}</span></a>}
                  </article>
                </Reveal>
              ))}
            </div>
          )}
          {c.packages.some((p) => p.price) && <p className="pfx-packnote">{t.packNote}</p>}
        </section>
      )
    ),
    process: (
      (c.process.length > 0 || c.faq.length > 0 || preview) && (
        <section id="proceso" className="pfx-sec">
          <div className="pfx-flow">
          <div>
          <Head kicker={t.procK}>{t.procH1} <i>{t.procH2}</i></Head>
          {c.process.length === 0 && <div className="pfx-empty">Vacío. Se llena en Portafolio, sección Proceso.</div>}
          {c.process.length > 0 && (
            <Reveal>
              <ol className="pfx-steps">
                {c.process.map((s, i) => (<li key={s}><em>{i + 1}</em><b>{s}</b></li>))}
              </ol>
            </Reveal>
          )}
          </div>
          {c.process.length > 0 && <OrbitIcons />}
          </div>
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
      )
    ),
    about: (
      (c.bio || preview) && (
        <section id="sobre-mi" className="pfx-sec pfx-about-wrap">
          <Reveal className="pfx-about-grid">
            {aboutPhotoUrl(c.about_photo) && <img className="pfx-about-photo" src={aboutPhotoUrl(c.about_photo)} alt={`${t.portrait} ${first || me().first}`} width={1000} height={1250} loading="lazy" />}
            <div>
            <p className="pfx-kick">{t.about}</p>
            <h2>{t.hi} <i>{first || me().first}.</i></h2>
            {c.bio ? <p className="pfx-about">{c.bio}</p> : <div className="pfx-empty">Vacío. Se llena en Portafolio, sección Sobre mí.</div>}
            </div>
          </Reveal>
        </section>
      )
    ),
    contact: (
      <Reveal>
        <section className="pfx-contact" id="contacto">
          {t.collabK && <p className="pfx-kick">{t.collabK}</p>}
          <h2>{t.collabH1}<i>{t.collabH2}</i></h2>
          {t.collabP && <p>{t.collabP}</p>}
          <InquiryForm lang={lang} pack={pack} onDrop={() => setPack('')} />
          {email && (
            <p className="pfx-alt">
              {t.preferMail} <a className="mail" href={mail(t.talk)}>{email}</a>{' '}
              <button type="button" className="pfx-link" onClick={() => void copy()}>{copied ? t.copied : t.copy}</button>
            </p>
          )}
        </section>
      </Reveal>
    )
  };
  const look = { ...typeVars(c.site.type), '--cream': c.site.paper, '--ink': c.site.ink, '--g': c.site.accent, '--on-g': onColor(c.site.accent), '--foot': foot } as CSSProperties;
  const pop = c.site.skin === 'pop';
  // El papel roto separa secciones: la primera sigue el fondo de la portada.
  const filled = order.filter((b) => blocks[b]);
  const shows = (b: Block) => !c.site.hide.includes(b);
  const sections = [
    !!firstWork && { id: 'trabajo', name: t.work },
    shows('services') && (c.services.length > 0 || c.packages.length > 0) && { id: 'servicios', name: t.services },
    shows('process') && (c.process.length > 0 || c.faq.length > 0) && { id: 'proceso', name: t.process },
    shows('about') && !!c.bio && { id: 'sobre-mi', name: t.about }
  ].filter((x): x is { id: string; name: string } => !!x);

  return (
    <div className={`pfx${pop ? ' pop' : ''}${editing ? ' tagging' : ''}`} id="inicio" style={look} ref={page}>
      {preview && !tagging && (
        <div className="pfx-prev">
          {t.prev}: {settings?.is_published ? t.pub : t.unpub}
          {forcePreview && <> · <Link to="/centro/portafolio">{t.back}</Link></>}
        </div>
      )}
      <header className="pfx-nav">
        <a className="pfx-brand" href="#inicio" aria-label={me().brand}>
          <svg className="pfx-mark" viewBox="0 0 64 44" aria-hidden="true">
            <rect x="4" y="12" width="40" height="28" rx="7" fill="none" stroke="currentColor" strokeWidth="3" />
            <path d="M20 19.5v13l11-6.5z" fill="currentColor" />
            <path d="M54 2l2.2 5.8L62 10l-5.8 2.2L54 18l-2.2-5.8L46 10l5.8-2.2z" fill="currentColor" />
          </svg>
          <span>{SALE ? <b>{settings?.display_name || me().brand}</b> : <><b>Dailin</b><small>Creates UGC</small></>}</span>
        </a>
        <nav aria-label="Principal">
          {sections.map((x) => <a key={x.id} href={`#${x.id}`}>{x.name}</a>)}
        </nav>
        <div className="pfx-navr">
          <div className="pfx-lang" role="group" aria-label="Language / Idioma">
            <button type="button" className={lang === 'en' ? 'on' : ''} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
            <span aria-hidden="true">/</span>
            <button type="button" className={lang === 'es' ? 'on' : ''} aria-pressed={lang === 'es'} onClick={() => setLang('es')}>ES</button>
          </div>
          {shows('contact') && <a className="pfx-talk" href="#contacto" data-mag=""><span data-mag-in="">{t.talk}</span></a>}
        </div>
      </header>

      <PfHero cfg={c.hero} lang={lang} kicker={c.kicker || t.kickerDefault} first={first || me().first} second={rest.length > 0 ? rest.join(' ') : SALE ? '' : 'Creates'} headline={c.headline} aiNote={t.heroAi} portrait={portrait} alt={`${t.portrait} ${first || me().first}`} specs={t.specs} email={email} mail={mail(t.talk)} ig={ig} tt={tt} />

      {order.map((b) => <Fragment key={b}>{b === firstWork && <div id="trabajo" />}<Band at={b} tags={c.site.tags} lang={lang} sel={sel} tear={pop && filled.indexOf(b) > 0 ? filled.indexOf(b) : undefined}>{blocks[b]}</Band></Fragment>)}

      <PfFooter lang={lang} line="" email={email} ig={ig} tt={tt} role={t.footRole} form={shows('contact')} />

      {clip && (
        <div className="pfx-box" role="dialog" aria-modal="true" aria-label={titleFor(clip)} onClick={() => setClip(null)}>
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
