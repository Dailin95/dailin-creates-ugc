import { BrandName } from '../components/BrandName';
import { me } from '../lib/yo';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LinksView } from '../components/LinksView';
import { PfFooter } from '../components/PfFooter';
import { readPage, type LinkPage } from '../lib/enlaces';
import { linksData, loadLinksRaw, type LinksRaw } from '../lib/enlacesdata';
import { setIcon } from '../lib/favicon';
import { readContent } from '../lib/portfolio';
import { saveLang, startLang, textsFor, type Lang } from '../lib/portfolioText';
import { supabase } from '../lib/supabase';
import { startVisit, track, watchPage } from '../lib/visitas';
import './portfolio.css';

const T = {
  es: { none: 'Esta página no está disponible por ahora.', see: 'Ver mi portafolio', err: 'No se pudo cargar. Revisa tu conexión y vuelve a abrir el enlace.', wait: 'Cargando…' },
  en: { none: 'This page is not available right now.', see: 'See my portfolio', err: 'It could not load. Check your connection and open the link again.', wait: 'Loading…' }
};

/** Centro de links público (`/links`), para la bio de Instagram y TikTok. Solo existe si Dailin lo publicó. */
export function Enlaces() {
  const [params] = useSearchParams();
  const [lang, setLang] = useState<Lang>(() => startLang(params.get('lang')));
  const first = useRef(lang);
  const root = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState<LinkPage | null | undefined>();
  const [failed, setFailed] = useState(false);
  const [raw, setRaw] = useState<LinksRaw | null>(null);
  useEffect(() => {
    setIcon('portafolio');
    document.querySelector('link[rel="manifest"]')?.remove();
    void Promise.all([supabase.from('link_pages').select('content').eq('is_published', true).maybeSingle(), loadLinksRaw()]).then(([{ data, error }, r]) => {
      setRaw(r);
      if (error) return setFailed(true);
      setPage(data ? readPage((data as { content: unknown }).content) : null);
    }, () => setFailed(true));
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = `Links · ${me().brand}`;
  }, [lang]);
  useEffect(() => {
    if (!page) return;
    let stop: (() => void) | undefined;
    let gone = false;
    void startVisit(first.current).then((ok) => {
      if (!ok || gone || !root.current) return;
      // Esta marca separa las visitas de esta página de las del portafolio (`link_stats`).
      track('seccion', 'enlaces');
      stop = watchPage(root.current);
    });
    return () => { gone = true; stop?.(); };
  }, [page]);
  const { data, look } = linksData(raw, lang);
  const t = T[lang];
  const pick = (l: Lang) => { setLang(l); saveLang(l); };
  return (
    <div className="pfx pop lk-page" style={look} ref={root}>
      <header className="pfx-nav">
        <Link className="lk-brand" to="/"><BrandName short /></Link>
        <div className="pfx-lang" role="group" aria-label="Language / Idioma">
          <button type="button" className={lang === 'en' ? 'on' : ''} aria-pressed={lang === 'en'} onClick={() => pick('en')}>EN</button>
          <span aria-hidden="true">/</span>
          <button type="button" className={lang === 'es' ? 'on' : ''} aria-pressed={lang === 'es'} onClick={() => pick('es')}>ES</button>
        </div>
      </header>
      <main>{page ? <LinksView page={page} data={data} lang={lang} /> : <p className="lk-none" role="status">{failed ? t.err : page === null ? <>{t.none} <Link to="/">{t.see}</Link></> : t.wait}</p>}</main>
      <PfFooter lang={lang} line="" email={data.email} ig={data.ig} tt={data.tt} role={textsFor(readContent(raw?.row?.sections).site, lang).footRole} />
    </div>
  );
}
