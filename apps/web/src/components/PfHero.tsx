import { useState, type CSSProperties } from 'react';
import { mediaUrl } from '../lib/portfolio';
import { FONTS, SHAPES, onColor, type HeroCfg, type HeroEl, type HeroPart, type HeroTag, type ShelfItem } from '../lib/site';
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

const ARROW = 'M3 2.5 21 10.4 12.9 13 9.8 21Z';
/** Mini tag. El color de la letra sale solo del fondo, salvo que ella elija otro. */
function MiniTag({ t, lang }: { t: HeroTag; lang: Lang }) {
  const text = ((lang === 'en' && t.en.trim()) || t.es).trim();
  if (!text) return null;
  const arrow = t.shape === 'cursor' || t.shape === 'cursor2';
  // Mitad del ancho aproximado: así nunca se corta en el borde de la pantalla.
  const vars = { '--x': `${t.x}%`, '--half': `${(text.length * 0.3 + (arrow ? 1.5 : 1)).toFixed(2)}em`, '--ts': t.size / 100, '--tb': t.bg } as CSSProperties;
  return (
    <div className={`pfx-tag s-${t.shape}`} data-el={t.id} style={{ ...vars, top: `${t.y}%`, transform: `translate(-50%,-50%) rotate(${t.rot}deg)`, color: t.color || onColor(t.bg) }}>
      {arrow && <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ARROW} fill={t.bg} stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" /></svg>}
      <span>{text}</span>
    </div>
  );
}

const isVideo = (p: string) => /\.(mp4|mov|webm|m4v)$/i.test(p);
const posterOf = (p: string) => (p.startsWith('site/') ? mediaUrl(p.replace(/\.\w+$/, '.webp')) : undefined);
const TAG = { ia: { es: 'Concepto creado con IA', en: 'AI-created concept' }, propia: { es: 'Muestra propia, no pagada', en: 'Self-made sample, not sponsored' } };
const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Portada «Estante»: productos a los lados y un teléfono que enseña la muestra del que se toca. */
function Shelf({ list, tags, lang, user }: { list: ShelfItem[]; tags: HeroTag[]; lang: Lang; user: string }) {
  // Abre con el primer video, si hay: es lo primero que busca una marca.
  const [id, setId] = useState('');
  const on = list.find((x) => x.id === id) ?? list.find((x) => isVideo(x.media)) ?? list[0];
  const name = (x: ShelfItem) => (lang === 'en' ? x.en.trim() || x.es : x.es);
  const half = Math.ceil(list.length / 2);
  // En el teléfono caben dos por lado: quedan los más cercanos al centro.
  const item = (x: ShelfItem, far: number) => (
    <button key={x.id} type="button" className={`pfx-prod${x.id === on.id ? ' on' : ''}${far > 1 ? ' far' : ''}`} style={{ '--ph': x.size / 100 } as CSSProperties} aria-pressed={x.id === on.id} aria-label={`${lang === 'en' ? 'See' : 'Ver'} ${name(x)}`} onClick={() => setId(x.id)}>
      <img src={mediaUrl(x.path)} alt="" draggable={false} />
      {isVideo(x.media) && <span className="pfx-tri" aria-hidden="true" />}
    </button>
  );
  return (
    <>
      <div className="pfx-shelf" data-stage="">
        <div className="pfx-side l">{list.slice(0, half).map((x, i) => item(x, half - 1 - i))}</div>
        <div className="pfx-dev" aria-live="polite">
          <div className="pfx-dev-in" key={on.id}>
            {isVideo(on.media)
              ? <video src={mediaUrl(on.media)} poster={posterOf(on.media)} muted loop playsInline autoPlay={!calm()} controls={calm()} aria-label={name(on)} />
              : <img src={mediaUrl(on.media)} alt={name(on)} />}
            <p><b>@{user}</b><span>{name(on)}</span>{on.tag && <small>{TAG[on.tag][lang]}</small>}</p>
          </div>
        </div>
        <div className="pfx-side r">{list.slice(half).map((x, i) => item(x, i))}</div>
        {tags.map((t) => <MiniTag key={t.id} t={t} lang={lang} />)}
      </div>
      <p className="pfx-tap">{lang === 'en' ? 'Tap a product to see what I created' : 'Toca un producto y mira lo que creé'}</p>
    </>
  );
}

type Props = { cfg: HeroCfg; lang: Lang; kicker: string; first: string; second: string; headline: string; aiNote: string; portrait: string; alt: string; specs: string; email: string; mail: string; ig: string; tt: string };

/** Portada del portafolio. La usan la página pública y el editor, para que lo que ajustas sea lo que sale. */
export function PfHero({ cfg, lang, kicker, first, second, headline, aiNote, portrait, alt, specs, email, mail, ig, tt }: Props) {
  const show = (p: HeroPart) => !cfg.hide.includes(p);
  const say = (x: { es: string; en: string }) => (lang === 'en' ? x.en.trim() || x.es : x.es);
  const chips = cfg.chips.map(say).filter((x) => x.trim());
  const vars = { '--hb': cfg.bg, '--nc': cfg.nameColor, '--ns': cfg.nameSize / 100, '--hbt': cfg.btnColor, '--hbc': onColor(cfg.btnColor) } as CSSProperties;
  const shelf = cfg.style === 'estante' && cfg.shelf.length > 0;
  const lead = show('headline') && headline.trim() ? <p className="pfx-lead">{headline}</p> : null;
  return (
    <section className={`pfx-hero${shelf ? ' shelf' : ''}${portrait ? ' has-photo' : ''}`} style={vars}>
      {show('kicker') && <p className="pfx-kick">{kicker}</p>}
      {shelf && lead}
      <h1 data-el="nombre" style={{ opacity: cfg.nameOp / 100 }}>
        <span>{first}</span>
        <span>{second}</span>
      </h1>
      {shelf && <Shelf list={cfg.shelf} tags={cfg.tags} lang={lang} user={ig || tt || 'dailincreatesugc'} />}
      {!shelf && (portrait || cfg.els.length > 0) && (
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
      {!shelf && show('chips') && chips.length > 0 && (
        <div className="pfx-chips" aria-label={specs}>
          {chips.map((c, i) => (
            <a key={i} className="pfx-chip" href={i === 2 ? '#servicios' : '#trabajo'}><b aria-hidden="true">{['▣', '✦', '≋'][i]}</b>{c}</a>
          ))}
        </div>
      )}
      {!shelf && lead}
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
      {!shelf && portrait && <p className="pfx-ainote">{aiNote}</p>}
      <svg className="pfx-torn" viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 26 C 60 10, 110 34, 170 22 S 280 6, 340 24 S 440 40, 520 22 S 640 8, 700 26 S 820 42, 900 24 S 1020 6, 1080 24 S 1160 36, 1200 20 L1200 60 L0 60 Z" fill="var(--cream)" />
      </svg>
    </section>
  );
}
