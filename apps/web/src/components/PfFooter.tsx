import { Link } from 'react-router-dom';
import { LEGAL_IDS, LEGAL_NAV } from '../lib/legal';
import type { Lang } from '../lib/portfolioText';

const T = {
  es: { explore: 'Explora', contact: 'Contacto', legal: 'Legal', form: 'Enviar solicitud', top: 'Volver arriba', rights: 'Todos los derechos reservados.', note: 'Los conceptos con IA y las marcas ficticias están identificados.' },
  en: { explore: 'Explore', contact: 'Contact', legal: 'Legal', form: 'Send a request', top: 'Back to top', rights: 'All rights reserved.', note: 'AI concepts and fictional brands are labeled.' }
};
type Props = { lang: Lang; line: string; links: { id: string; name: string }[]; email: string; ig: string; tt: string; role: string; form?: boolean };

export function PfFooter({ lang, line, links, email, ig, tt, role, form = true }: Props) {
  const t = T[lang];
  return (
    <footer className="pfx-footer">
      <svg viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 26C60 10 110 34 170 22S280 6 340 24S440 40 520 22S640 8 700 26S820 42 900 24S1020 6 1080 24S1160 36 1200 20V0H0Z" fill="var(--cream)" /></svg>
      <div className="in">
        <div className="who">
          <p className="pfx-fname">Dailin <i>Creates</i> UGC</p>
          <p>{line || role}</p>
        </div>
        {links.length > 0 && (
          <nav aria-label={t.explore}>
            <h2>{t.explore}</h2>
            {links.map((l) => <Link key={l.id} to={`/#${l.id}`}>{l.name}</Link>)}
          </nav>
        )}
        <div className="how">
          <h2>{t.contact}</h2>
          {form && <Link to="/#contacto">{t.form}</Link>}
          {email && <a href={`mailto:${email}`} className="mail">{email}</a>}
          {ig && <a href={`https://instagram.com/${ig}`} target="_blank" rel="noreferrer">Instagram</a>}
          {tt && <a href={`https://tiktok.com/@${tt}`} target="_blank" rel="noreferrer">TikTok</a>}
        </div>
        <nav aria-label={t.legal}>
          <h2>{t.legal}</h2>
          {LEGAL_IDS.map((k) => <Link key={k} to={`/legal/${k}`}>{LEGAL_NAV[lang][k]}</Link>)}
        </nav>
      </div>
      <div className="end">
        <p>© {new Date().getFullYear()} Dailin Creates UGC. {t.rights} {t.note}</p>
        <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>{t.top} <span aria-hidden="true">↑</span></button>
      </div>
    </footer>
  );
}
