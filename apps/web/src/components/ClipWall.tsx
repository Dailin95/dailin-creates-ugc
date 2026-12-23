import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { fmtDur, isLowRes } from '../lib/clipmeta';
import { NO_THEME, THEMES } from '../lib/themes';
import { matches } from '../lib/match';
import '../pages/terminados.css';
import './clipwall.css';

export type WallClip = {
  id: string; filename: string | null; project_name: string | null; duration_seconds: number | null; thumbnail: string | null;
  theme?: string | null; shot_at?: string | null; notes?: string | null; width?: number | null; height?: number | null; transcript?: { text?: string } | null;
};
export const ALL = 'Todo';
const themeOf = (c: WallClip) => c.theme || NO_THEME;
const when = (c: WallClip) => (c.shot_at ? new Date(c.shot_at).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin fecha');

/** Los temas que ya tienen clips, en orden, y los que inventó ella. */
export function themesIn(clips: WallClip[]): string[] {
  const used = new Set(clips.map(themeOf));
  const own = [...used].filter((t) => t !== NO_THEME && !THEMES.includes(t)).sort((a, b) => a.localeCompare(b, 'es'));
  return [...THEMES.filter((t) => used.has(t)), ...own, ...(used.has(NO_THEME) ? [NO_THEME] : [])];
}
export const inTheme = (clips: WallClip[], theme: string, q = '') =>
  clips.filter((c) => (theme === ALL || themeOf(c) === theme) && (!q.trim() || matches(`${c.filename ?? ''} ${c.project_name ?? ''} ${c.theme ?? ''} ${c.notes ?? ''} ${c.transcript?.text ?? ''}`, q)));

/** Todos los clips juntos, por tema. Tocar uno lo escoge; el número es su lugar en el video. */
export function ClipWall<T extends WallClip>({ clips, theme, onTheme, picked, onPick, onSee }: { clips: T[]; theme: string; onTheme: (t: string) => void; picked: string[]; onPick: (ids: string[]) => void; onSee?: (c: T) => void }) {
  const [q, setQ] = useState('');
  const [max, setMax] = useState(90);
  const themes = themesIn(clips);
  const list = inTheme(clips, theme, q) as T[];
  useEffect(() => setMax(90), [theme, q]);
  const cover = (t: string) => inTheme(clips, t).find((c) => c.thumbnail)?.thumbnail;
  // Por lugar o proyecto, y dentro por fecha: así se ve de qué salida es cada toma.
  const places = [...new Set(list.map((c) => c.project_name ?? 'Sin nombre'))];
  let left = max;
  const toggle = (id: string) => onPick(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  return (
    <div className="cw">
      <div className="cw-themes" role="group" aria-label="Temas">
        {[ALL, ...themes].map((t) => {
          const n = inTheme(clips, t).length;
          const img = cover(t);
          return (
            <button key={t} type="button" className={`cw-theme${t === theme ? ' on' : ''}`} aria-pressed={t === theme} onClick={() => onTheme(t)}>
              {img ? <img src={img} alt="" /> : <i aria-hidden="true" />}
              <span><b>{t}</b><small>{n === 1 ? '1 video' : `${n} videos`}</small></span>
            </button>
          );
        })}
      </div>
      <input className="crud-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por lugar, nombre o lo que dices" aria-label="Buscar videos" />
      {list.length === 0 && <div className="empty">{q ? 'Ningún video coincide con tu búsqueda.' : 'Aquí todavía no hay videos.'}</div>}
      {places.map((p) => {
        const mine = list.filter((c) => (c.project_name ?? 'Sin nombre') === p);
        const show = mine.slice(0, Math.max(0, left));
        left -= show.length;
        if (!show.length) return null;
        const all = mine.every((c) => picked.includes(c.id));
        return (
          <section key={p}>
            <div className="cw-place">
              <h2>{p}</h2>
              <button type="button" className="cw-all" onClick={() => onPick(all ? picked.filter((id) => !mine.some((c) => c.id === id)) : [...picked, ...mine.map((c) => c.id).filter((id) => !picked.includes(id))])}>{all ? 'Quitar todos' : `Elegir los ${mine.length}`}</button>
            </div>
            <div className="cw-grid">
              {show.map((c) => {
                const n = picked.indexOf(c.id);
                return (
                  <div key={c.id} className={`cw-clip${n >= 0 ? ' on' : ''}`}>
                    <button type="button" className="cw-pick" aria-pressed={n >= 0} aria-label={`${n >= 0 ? 'Quitar' : 'Elegir'} ${c.filename ?? 'video'}, ${when(c)}`} onClick={() => toggle(c.id)}>
                      {c.thumbnail ? <img src={c.thumbnail} alt="" loading="lazy" /> : <span>{c.filename}</span>}
                      <b className="cw-n" aria-hidden="true">{n >= 0 ? n + 1 : ''}</b>
                      {isLowRes(c) && <em className="low-tag">Baja calidad</em>}
                    </button>
                    {onSee && <button type="button" className="cw-see" aria-label={`Ver ${c.filename ?? 'video'}`} onClick={() => onSee(c)}><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 5l11 7-11 7z" /></svg></button>}
                    <small>{fmtDur(c.duration_seconds)}</small>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      {list.length > max && <button type="button" className="btn ghost" onClick={() => setMax(max + 90)}>Ver más ({list.length - max})</button>}
    </div>
  );
}

/** La Galería dentro de Montaje: escoge tomas de cualquier día y súmalas al video abierto. */
export function ClipSheet<T extends WallClip>({ clips, start, onDone, onClose }: { clips: T[]; start: string[]; onDone: (ids: string[]) => void; onClose: () => void }) {
  const [picked, setPicked] = useState(start);
  const [theme, setTheme] = useState(ALL);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return createPortal(
    <div className="cw-sheet" role="dialog" aria-modal="true" aria-label="Escoge tomas de tu Galería">
      <header><h2>Escoge tus tomas</h2><button type="button" className="btn ghost small" onClick={onClose}>Cerrar</button></header>
      <div className="cw-scroll"><ClipWall clips={clips} theme={theme} onTheme={setTheme} picked={picked} onPick={setPicked} /></div>
      <footer><button type="button" className="btn pink" disabled={!picked.length} onClick={() => onDone(picked)}>{picked.length === 1 ? 'Usar 1 toma' : `Usar ${picked.length} tomas`}</button></footer>
    </div>,
    document.body
  );
}
