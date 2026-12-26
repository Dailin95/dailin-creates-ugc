import type { CSSProperties } from 'react';
import { TAG_ARROW, onColor, type Tag } from '../lib/site';
import type { Lang } from '../lib/portfolioText';
import './minitag.css';

/** Mini tag. El color de la letra sale solo del fondo, salvo que ella elija otro. Sin `at` es una muestra suelta. */
export function MiniTag({ t, lang, at, cls = '' }: { t: Tag; lang: Lang; at?: { x: number; y: number; p?: { x: number; y: number } }; cls?: string }) {
  const text = ((lang === 'en' && t.en.trim()) || t.es).trim();
  if (!text) return null;
  const arrow = t.shape === 'cursor' || t.shape === 'cursor2';
  // Mitad del ancho aproximado: así nunca se corta en el borde de la pantalla.
  const vars = { '--x': `${at?.x ?? 0}%`, '--half': `${(text.length * 0.3 + (arrow ? 1.5 : 1)).toFixed(2)}em`, ...(at ? { '--y': `${at.y}%` } : {}), ...(at?.p ? { '--px': `${at.p.x}%`, '--py': `${at.p.y}%` } : {}), '--ts': t.size / 100, '--tb': t.bg } as CSSProperties;
  return (
    <div className={`pfx-tag s-${t.shape}${at ? '' : ' still'}${cls && ` ${cls}`}`} data-el={t.id} style={{ ...vars, ...(at ? { top: 'var(--y)', transform: `translate(-50%,-50%) rotate(${t.rot}deg)` } : { transform: `rotate(${Math.max(-8, Math.min(8, t.rot))}deg)` }), color: t.color || onColor(t.bg) }}>
      {arrow && <svg viewBox="0 0 24 24" aria-hidden="true"><path d={TAG_ARROW} fill={t.bg} stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" /></svg>}
      <span>{text}</span>
    </div>
  );
}
