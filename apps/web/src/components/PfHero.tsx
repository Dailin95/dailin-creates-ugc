import { type CSSProperties } from 'react';
import { mediaUrl } from '../lib/portfolio';
import { FONTS, SHAPES, onColor, type HeroCfg, type HeroEl, type HeroPart } from '../lib/site';
import type { Lang } from '../lib/portfolioText';

const Z: Record<HeroEl['layer'], number> = { back: 0, mid: 1, front: 3 };

function El({ e, lang }: { e: HeroEl; lang: Lang }) {
  const wide = e.kind === 'forma' || e.kind === 'imagen';
  const box = `calc(var(--w) * ${e.size / 100})`;
  const text = lang === 'en' ? e.en.trim() || e.es : e.es;
  // Mitad del ancho aproximado del texto: en el teléfono frena la etiqueta antes de que se corte en el borde.
  const half = `${(Math.max(...text.split('\n').map((x) => x.length)) * 0.26 + 1.1).toFixed(2)}em`;
  const vars: Record<string, string> = { '--x': `${e.x}%`, '--half': half };
  const st: CSSProperties = {
    ...vars, left: `${e.x}%`, top: `${e.y}%`, transform: `translate(-50%,-50%) rotate(${e.rot}deg)`, opacity: e.op / 100, zIndex: Z[e.layer], color: e.color,
    ...(wide ? { width: box } : { fontSize: `max(11px, ${box})`, fontFamily: FONTS[e.font].css, fontStyle: e.font === 'cursiva' ? 'italic' : undefined })
  };
  if (e.kind === 'imagen' && !e.path) return null;
  if (!wide && !text.trim()) return null;
  const sh = SHAPES[e.shape];
  return (
    <div className={`pfx-el k-${e.kind}`} data-el={e.id} style={st} aria-hidden={wide || undefined}>
      {e.kind === 'imagen' && <img src={mediaUrl(e.path)} alt="" draggable={false} />}
      {e.kind === 'forma' && (
        <svg viewBox="0 0 100 100"><path d={sh.d} fill={sh.line ? 'none' : 'currentColor'} stroke={sh.line ? 'currentColor' : 'none'} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" /></svg>
      )}
      {!wide && <span style={e.kind === 'texto' ? undefined : { background: e.bg }}>{text}</span>}
    </div>
  );
}

type Props = { cfg: HeroCfg; lang: Lang; kicker: string; first: string; second: string; headline: string; aiNote: string; portrait: string; alt: string; specs: string; email: string; mail: string; ig: string; tt: string };

/** Portada del portafolio. La usan la página pública y el editor, para que lo que ajustas sea lo que sale. */
export function PfHero({ cfg, lang, kicker, first, second, headline, aiNote, portrait, alt, specs, email, mail, ig, tt }: Props) {
  const show = (p: HeroPart) => !cfg.hide.includes(p);
  const say = (x: { es: string; en: string }) => (lang === 'en' ? x.en.trim() || x.es : x.es);
  const chips = cfg.chips.map(say).filter((x) => x.trim());
  const vars = { '--hb': cfg.bg, '--nc': cfg.nameColor, '--ns': cfg.nameSize / 100, '--hbt': cfg.btnColor, '--hbc': onColor(cfg.btnColor) } as CSSProperties;
  return (
    <section className={`pfx-hero${portrait ? ' has-photo' : ''}`} style={vars}>
      {show('kicker') && <p className="pfx-kick">{kicker}</p>}
      <h1 data-el="nombre" style={{ opacity: cfg.nameOp / 100 }}>
        <span>{first}</span>
        <span>{second}</span>
      </h1>
      {(portrait || cfg.els.length > 0) && (
        <div className={`pfx-portrait${portrait ? '' : ' bare'}`} data-stage="">
          {portrait && (
            <img
              src={portrait}
              alt={alt}
              data-el="foto"
              draggable={false}
              fetchPriority="high"
              style={{ zIndex: cfg.photoBack ? 0 : 2, opacity: cfg.photoOp / 100, transform: `translate(${cfg.photoX}%,${cfg.photoY}%) scale(${cfg.photoSize / 100})` }}
            />
          )}
          {cfg.els.map((e) => <El key={e.id} e={e} lang={lang} />)}
        </div>
      )}
      {show('chips') && chips.length > 0 && (
        <div className="pfx-chips" aria-label={specs}>
          {chips.map((c, i) => (
            <a key={i} className="pfx-chip" href={i === 2 ? '#servicios' : '#trabajo'}><b aria-hidden="true">{['▣', '✦', '≋'][i]}</b>{c}</a>
          ))}
        </div>
      )}
      {show('headline') && headline.trim() && <p className="pfx-lead">{headline}</p>}
      {show('button') && say(cfg.button).trim() && <a className="pfx-explore" href="#trabajo" data-mag=""><span data-mag-in="">{say(cfg.button)} <span aria-hidden="true">↓</span></span></a>}
      {show('socials') && (ig || tt) && (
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
      {show('email') && email && <a className="pfx-hmail" href={mail}>{email}</a>}
      {portrait && <p className="pfx-ainote">{aiNote}</p>}
      <svg className="pfx-torn" viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 26 C 60 10, 110 34, 170 22 S 280 6, 340 24 S 440 40, 520 22 S 640 8, 700 26 S 820 42, 900 24 S 1020 6, 1080 24 S 1160 36, 1200 20 L1200 60 L0 60 Z" fill="var(--cream)" />
      </svg>
    </section>
  );
}
