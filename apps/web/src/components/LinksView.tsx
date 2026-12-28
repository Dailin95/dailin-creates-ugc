import { me } from '../lib/yo';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FIXED, PARTS, linkUrl, say, type LinkItem, type LinkPage, type Part } from '../lib/enlaces';
import { aboutOf, type Work } from '../lib/mediakit';
import { L } from '../lib/portfolioText';
import { isAi, mediaUrl, type Project } from '../lib/portfolio';
import { tornPath } from '../lib/torn';
import { track } from '../lib/visitas';
import '../pages/enlaces.css';

const TORN = tornPath(31);
const T = {
  es: { from: 'Desde', brands: 'Si eres una marca', more: 'Más links', videos: 'Mis videos', play: 'Ver', close: 'Cerrar', serie: 'Mi serie animada', serieNote: 'Hecha con IA', demos: 'Demos que puedes tocar', demosNote: 'Conceptos propios, con imágenes de IA', follow: 'Sígueme' },
  en: { from: 'From', brands: 'For brands', more: 'More links', videos: 'My videos', play: 'Play', close: 'Close', serie: 'My animated series', serieNote: 'Made with AI', demos: 'Demos you can try', demosNote: 'My own concepts, with AI images', follow: 'Follow me' }
};
export type LinksData = { email: string; bio: string; portrait: string; kit: boolean; price: string; works: Work[]; chapter: string; demo?: Project; ig: string; tt: string };

/** `name`: cómo sale en Visitas, siempre en español. */
/** Páginas del sitio que no son de la app: se abren de verdad. Con `Link` la app no las conoce y manda a la portada. */
const APART = /^\/(planner|tarjetas)(\/|\?|#|$)/;
function Go({ url, name, children }: { url: string; name: string; children: React.ReactNode }) {
  if (url.startsWith('/') && !APART.test(url)) return <Link to={url} data-link={name}>{children}</Link>;
  return <a href={url} data-link={name} {...(url.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{children}</a>;
}

/** El centro de links, igual en su página pública y en la vista previa del Centro. Lo que no abre no sale. */
export function LinksView({ page, data, lang, as: H = 'h1' }: { page: LinkPage; data: LinksData; lang: 'es' | 'en'; as?: 'h1' | 'h2' }) {
  const t = T[lang];
  const S = H === 'h1' ? 'h2' : 'h3';
  const [clip, setClip] = useState<Work | null>(null);
  const back = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!clip) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setClip(null);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('keydown', esc); back.current?.focus(); };
  }, [clip]);
  const shows = (p: Part) => !page.hide.includes(p);
  const urlOf = (l: LinkItem) => (l.id === 'media-kit' && !data.kit ? '' : l.id === 'paquetes' && !data.price ? '' : l.id === 'correo' ? (data.email ? `mailto:${data.email}` : '') : linkUrl(l.url));
  const links = page.items.map((l) => ({ ...l, to: urlOf(l), name: say({ es: l.es, en: l.en }, lang), note: say({ es: l.noteEs, en: l.noteEn }, lang) || (l.id === 'paquetes' && data.price ? `${t.from} ${data.price}` : '') })).filter((l) => !l.hidden && l.to && l.name);
  const big = links.filter((l) => l.big);
  // Lo que ella agrega puede no ser para marcas: va en su propio grupo.
  const lists = [[t.brands, links.filter((l) => !l.big && FIXED.includes(l.id))], [t.more, links.filter((l) => !l.big && !FIXED.includes(l.id))]] as const;
  const videos = data.works.filter((w) => !isAi(w.description)).slice(0, 3);
  const about = aboutOf(videos, lang);
  const cover = (w: Work) => (w.media_path.startsWith('site/') ? mediaUrl(w.media_path.replace(/\.\w+$/, '.webp')) : undefined);
  return (
    <div className="lk">
      <section className="lk-hero" id="enlaces">
        <div className="in">
          <div className="lk-say">
            {say(page.hi, lang) && <p className="lk-hi">{say(page.hi, lang)}</p>}
            <H>{say(page.title, lang)} <br /><i>{say(page.mark, lang)}</i></H>
          </div>
          {data.portrait && <img src={data.portrait} alt={me().first} />}
          {data.portrait && <p className="lk-ai">{L[lang].heroAi}</p>}
        </div>
        <svg viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true"><path d={TORN} fill="var(--cream)" /></svg>
      </section>
      <div className="lk-body">
        <div className="lk-col">
          <p className="lk-bio">{say(page.text, lang) || data.bio}</p>
          <div className="lk-big">{big.map((l) => <Go key={l.id} url={l.to} name={l.es || l.en}><b>{l.name}</b>{l.note && <small>{l.note}</small>}</Go>)}</div>
          {lists.filter(([, ls]) => ls.length > 0).map(([h, ls]) => (
            <section className="lk-list" key={h}>
              <S>{h}</S>
              <ul>{ls.map((l) => <li key={l.id}><Go url={l.to} name={l.es || l.en}><span><b>{l.name}</b>{l.note && <small>{l.note}</small>}</span><em aria-hidden="true">→</em></Go></li>)}</ul>
            </section>
          ))}
          {shows('redes') && (data.ig || data.tt) && (
            <section className="lk-net">
              <S>{t.follow}</S>
              <div>
                {data.ig && <Go url={`https://instagram.com/${data.ig}`} name="Instagram"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5.5" /><circle cx="12" cy="12" r="4.2" /><circle cx="17.2" cy="6.8" r=".9" fill="currentColor" /></svg>Instagram</Go>}
                {data.tt && <Go url={`https://tiktok.com/@${data.tt}`} name="TikTok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3v11.5a4 4 0 1 1-4-4M14 3c.3 2.9 2.2 4.8 5 5" /></svg>TikTok</Go>}
              </div>
            </section>
          )}
        </div>
        <div className="lk-col">
          {shows('videos') && videos.length > 0 && (
            <section>
              <S>{t.videos}</S>
              <ul className="lk-reels">
                {videos.map((w) => (
                  <li key={w.media_path}>
                    <button type="button" data-link={`Video: ${w.title}`} aria-label={`${t.play}: ${about[w.media_path].title}`} onClick={(e) => { back.current = e.currentTarget; setClip(w); track('video', w.title); }}>
                      {cover(w) ? <img src={cover(w)} alt="" loading="lazy" /> : <video src={`${mediaUrl(w.media_path)}#t=0.1`} muted playsInline preload="metadata" />}
                      <span aria-hidden="true" />
                    </button>
                    <b>{about[w.media_path].title}</b>
                    {about[w.media_path].note && <small>{about[w.media_path].note}</small>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {((shows('serie') && data.chapter) || (shows('demos') && data.demo)) && (
            <section className="lk-cards">
              {shows('serie') && data.chapter && <Link to="/#ia" data-link={PARTS.serie}><img src={data.chapter} alt="" loading="lazy" /><span><small>{t.serie}</small><b>{PARTS.serie}</b><small>{t.serieNote}</small></span></Link>}
              {shows('demos') && data.demo && <Link to="/#web" data-link={PARTS.demos}><img src={mediaUrl(data.demo.cover)} alt="" loading="lazy" /><span><b>{t.demos}</b><small>{t.demosNote}</small></span></Link>}
            </section>
          )}
        </div>
      </div>
      {clip && (
        <div className="pfx-box" role="dialog" aria-modal="true" aria-label={about[clip.media_path]?.title} onClick={() => setClip(null)}>
          <div className="pfx-phone big" onClick={(e) => e.stopPropagation()}><span className="pfx-screen"><video src={mediaUrl(clip.media_path)} poster={cover(clip)} controls playsInline autoPlay /></span></div>
          <button type="button" className="pfx-x" autoFocus onClick={() => setClip(null)} aria-label={t.close}>×</button>
        </div>
      )}
    </div>
  );
}
