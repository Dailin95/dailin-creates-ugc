import { BrandName } from './BrandName';
import { me } from '../lib/yo';
import { Link } from 'react-router-dom';
import { LEGAL_IDS, LEGAL_NAV } from '../lib/legal';
import type { Lang } from '../lib/portfolioText';
import { tornPath } from '../lib/torn';

const TORN = tornPath(23);

const T = {
  es: { contact: 'Contacto', legal: 'Legal', form: 'Enviar solicitud', top: 'Volver arriba', rights: 'Todos los derechos reservados.' },
  en: { contact: 'Contact', legal: 'Legal', form: 'Send a request', top: 'Back to top', rights: 'All rights reserved.' }
};
type Props = { lang: Lang; line: string; email: string; ig: string; tt: string; role: string; form?: boolean };

export function PfFooter({ lang, line, email, ig, tt, role, form = true }: Props) {
  const t = T[lang];
  return (
    <footer className="pfx-footer">
      <svg viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true"><path d={TORN} transform="matrix(1 0 0 -1 0 60)" fill="var(--cream)" /></svg>
      <div className="in">
        <div className="who">
          <p className="pfx-fname"><BrandName /></p>
          <p>{line || role}</p>
        </div>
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
        <p>© {new Date().getFullYear()} {me().brand}. {t.rights}</p>
        <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>{t.top} <span aria-hidden="true">↑</span></button>
      </div>
    </footer>
  );
}
