import type { ReactNode } from 'react';
import { MiniTag } from './MiniTag';
import { tornPath } from '../lib/torn';
import type { Block, SiteTag } from '../lib/site';
import type { Lang } from '../lib/portfolioText';

const TEARS = [11, 37, 58, 83].map(tornPath);

/** Una sección del portafolio con sus mini tags encima. En pantallas anchas usa el lugar `w`, si lo tiene. */
export function Band({ at, tags, lang, sel, tear, children }: { /** Borde de papel roto arriba: número distinto por sección. */ tear?: number; at: Block; tags: SiteTag[]; lang: Lang; sel?: string; children: ReactNode }) {
  if (!children) return null;
  const c = (t: SiteTag, x: string) => `${x}${sel === t.id ? ' sel' : ''}`.trim();
  return (
    <div className="pfx-band" data-band={at}>
      {tear !== undefined && <svg className="pfx-tear" viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true"><path d={TEARS[tear % TEARS.length]} transform="translate(0,-9)" className="w" /><path d={TEARS[tear % TEARS.length]} /></svg>}
      {children}
      <div className="pfx-band-in">
        {tags.map((t) => t.p.at === at && <MiniTag key={t.id} t={t} at={t.p} lang={lang} cls={c(t, t.w ? 'only-p' : '')} />)}
        {tags.map((t) => t.w?.at === at && <MiniTag key={`${t.id}-w`} t={t} at={t.w} lang={lang} cls={c(t, 'only-w')} />)}
      </div>
    </div>
  );
}
