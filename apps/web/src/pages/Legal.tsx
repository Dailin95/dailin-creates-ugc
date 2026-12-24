import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { PfFooter } from '../components/PfFooter';
import { setIcon } from '../lib/favicon';
import { LEGAL, LEGAL_IDS, LEGAL_NAV, UPDATED, type LegalId } from '../lib/legal';
import { EMPTY_CONTENT, handle, localize, readContent, type Socials } from '../lib/portfolio';
import { saveLang, startLang, textsFor, type Lang } from '../lib/portfolioText';
import { PAGE_LOOK, lastLook, onColor, typeVars } from '../lib/site';
import { supabase } from '../lib/supabase';
import './portfolio.css';

const T = {
  es: { back: 'Volver al portafolio', date: 'Última actualización', ask: '¿Tienes una pregunta?', write: 'Escríbeme a', form: 'Escríbeme desde el formulario' },
  en: { back: 'Back to portfolio', date: 'Last updated', ask: 'Have a question?', write: 'Write to me at', form: 'Write to me using the form' }
};
type Row = { headline: string | null; bio: string | null; contact_email: string | null; socials: Socials | null; sections: unknown };

/** Privacidad, términos y uso de IA. El correo y los colores salen del portafolio publicado; el texto, de `lib/legal.ts`. */
export function Legal() {
  const { doc } = useParams();
  const [params] = useSearchParams();
  const [lang, setLangRaw] = useState<Lang>(() => startLang(params.get('lang')));
  const [row, setRow] = useState<Row | null>(null);
  const id = LEGAL_IDS.find((x) => x === doc) as LegalId | undefined;
  const c = useMemo(() => localize(row ? readContent(row.sections) : EMPTY_CONTENT, row?.headline ?? null, row?.bio ?? null, lang), [row, lang]);
  const p = id && LEGAL[lang][id];
  useEffect(() => {
    setIcon('portafolio');
    document.querySelector('link[rel="manifest"]')?.remove();
    void supabase.from('portfolio_settings').select('headline,bio,contact_email,socials,sections').eq('is_published', true).maybeSingle().then(({ data }) => setRow(data as Row | null));
  }, []);
  // Con llaves: en Chrome nuevo `scrollTo` devuelve una promesa y React la tomaría como función de limpieza.
  useEffect(() => { window.scrollTo(0, 0); }, [id]);
  useEffect(() => {
    document.documentElement.lang = lang;
    if (p) document.title = `${p.title} · Dailin Creates UGC`;
  }, [lang, p]);
  if (!id || !p) return <Navigate to="/legal/privacidad" replace />;
  const t = T[lang];
  const email = row?.contact_email ?? '';
  const setLang = (l: Lang) => { setLangRaw(l); saveLang(l); };
  // Hasta que llegan los colores publicados usa los últimos vistos, para que no salga de un color y cambie a otro.
  const w = row ? { accent: c.site.accent, foot: c.hero.style === 'estante' ? PAGE_LOOK.estante.foot : c.hero.bg } : lastLook();
  const look = { ...typeVars(c.site.type), '--cream': c.site.paper, '--ink': c.site.ink, '--g': w.accent, '--on-g': onColor(w.accent), '--foot': w.foot } as CSSProperties;
  return (
    <div className="pfx" style={look}>
      <header className="pfx-nav">
        <Link className="pfx-back" to="/"><span aria-hidden="true">←</span> {t.back}</Link>
        <div className="pfx-lang" role="group" aria-label="Language / Idioma">
          <button type="button" className={lang === 'en' ? 'on' : ''} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
          <span aria-hidden="true">/</span>
          <button type="button" className={lang === 'es' ? 'on' : ''} aria-pressed={lang === 'es'} onClick={() => setLang('es')}>ES</button>
        </div>
      </header>
      <main className="pfx-legal">
        <nav aria-label="Legal">
          {LEGAL_IDS.map((k) => <Link key={k} to={`/legal/${k}`} aria-current={k === id ? 'page' : undefined}>{LEGAL_NAV[lang][k]}</Link>)}
        </nav>
        <h1>{p.title}</h1>
        <p className="date">{t.date}: {UPDATED[lang]}</p>
        <p className="short">{p.short}</p>
        {p.parts.map(([h, xs]) => {
          const list = xs.filter((x) => x.startsWith('- '));
          const at = xs.findIndex((x) => x.startsWith('- '));
          const text = (from: number, to?: number) => xs.slice(from, to).filter((x) => !x.startsWith('- ')).map((x) => <p key={x}>{x}</p>);
          return (
            <section key={h}>
              <h2>{h}</h2>
              {text(0, at < 0 ? undefined : at)}
              {at >= 0 && <ul>{list.map((x) => <li key={x}>{x.slice(2)}</li>)}</ul>}
              {at >= 0 && text(at)}
            </section>
          );
        })}
        <section className="ask">
          <h2>{t.ask}</h2>
          {email ? <p>{t.write} <a href={`mailto:${email}`}>{email}</a></p> : <p><Link to="/#contacto">{t.form}</Link></p>}
        </section>
      </main>
      <PfFooter lang={lang} line={c.headline} links={[]} email={email} ig={handle(row?.socials?.instagram)} tt={handle(row?.socials?.tiktok)} role={textsFor(c.site, lang).footRole} />
    </div>
  );
}
