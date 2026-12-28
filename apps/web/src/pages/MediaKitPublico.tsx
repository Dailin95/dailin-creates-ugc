import { me } from '../lib/yo';
import { useEffect, useState, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { KitView } from '../components/KitView';
import { PfFooter } from '../components/PfFooter';
import { setIcon } from '../lib/favicon';
import { EMPTY, aboutOf, loadWorks, type Kit, type Work } from '../lib/mediakit';
import { EMPTY_CONTENT, handle, localize, readContent, type Socials } from '../lib/portfolio';
import { saveLang, startLang, textsFor, type Lang } from '../lib/portfolioText';
import { PAGE_LOOK, lastLook, onColor, typeVars } from '../lib/site';
import { supabase } from '../lib/supabase';
import './portfolio.css';

const T = {
  es: { back: 'Ver mi portafolio', none: 'Este media kit no está disponible por ahora.', err: 'No se pudo cargar. Revisa tu conexión y vuelve a abrir el enlace.', wait: 'Cargando…' },
  en: { back: 'See my portfolio', none: 'This media kit is not available right now.', err: 'It could not load. Check your connection and open the link again.', wait: 'Loading…' }
};
type KitRow = { title: string; language: Lang; content: Partial<Kit> };
type Row = { headline: string | null; bio: string | null; contact_email: string | null; socials: Socials | null; sections: unknown };

/** Enlace público del media kit (`/media-kit`). Solo existe lo que Dailin publicó; si falta su idioma, sale el otro. */
export function MediaKitPublico() {
  const [params] = useSearchParams();
  const [want, setWant] = useState<Lang>(() => startLang(params.get('lang')));
  const [kits, setKits] = useState<KitRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [works, setWorks] = useState<Work[]>([]);
  const [row, setRow] = useState<Row | null>(null);
  useEffect(() => {
    setIcon('portafolio');
    document.querySelector('link[rel="manifest"]')?.remove();
    // El kit espera a los títulos y avisos de sus videos: nunca sale una muestra sin decir qué es.
    void Promise.all([supabase.from('media_kits').select('title,language,content').eq('is_published', true), loadWorks()]).then(([{ data, error }, w]) => {
      if (error) return setFailed(true);
      setWorks(w);
      setKits((data ?? []) as KitRow[]);
    });
    void supabase.from('portfolio_settings').select('headline,bio,contact_email,socials,sections').eq('is_published', true).maybeSingle().then(({ data }) => setRow(data as Row | null));
  }, []);
  const kit = kits?.find((k) => k.language === want) ?? kits?.[0];
  const lang = kit?.language ?? want;
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = `Media kit · ${me().brand}`;
  }, [lang]);
  const c = localize(row ? readContent(row.sections) : EMPTY_CONTENT, row?.headline ?? null, row?.bio ?? null, lang);
  const w = row ? { accent: c.site.accent, foot: c.hero.style === 'estante' ? PAGE_LOOK.estante.foot : c.hero.bg } : lastLook();
  const look = { ...typeVars(c.site.type), '--cream': c.site.paper, '--ink': c.site.ink, '--g': w.accent, '--on-g': onColor(w.accent), '--foot': w.foot } as CSSProperties;
  const t = T[lang];
  const pick = (l: Lang) => { setWant(l); saveLang(l); };
  return (
    <div className="pfx" style={look}>
      <header className="pfx-nav">
        <Link className="pfx-back" to="/"><span aria-hidden="true">←</span> {t.back}</Link>
        {(kits?.length ?? 0) > 1 && (
          <div className="pfx-lang" role="group" aria-label="Language / Idioma">
            <button type="button" className={lang === 'en' ? 'on' : ''} aria-pressed={lang === 'en'} onClick={() => pick('en')}>EN</button>
            <span aria-hidden="true">/</span>
            <button type="button" className={lang === 'es' ? 'on' : ''} aria-pressed={lang === 'es'} onClick={() => pick('es')}>ES</button>
          </div>
        )}
      </header>
      <main className="mk-public">
        {kit ? <KitView as="h1" name={kit.title} kit={{ ...EMPTY, ...kit.content }} lang={lang} about={aboutOf(works, lang)} /> : <p role="status">{failed ? t.err : kits ? t.none : t.wait}</p>}
      </main>
      <PfFooter lang={lang} line="" email={row?.contact_email ?? ''} ig={handle(row?.socials?.instagram)} tt={handle(row?.socials?.tiktok)} role={textsFor(c.site, lang).footRole} />
    </div>
  );
}
