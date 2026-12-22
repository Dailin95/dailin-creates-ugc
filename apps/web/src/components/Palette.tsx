import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { loadIndex, search, snippet, type Hit } from '../lib/search';
import './palette.css';

/** Abre el buscador general, con un texto ya escrito si se le pasa. */
export const openSearch = (text = '') => window.dispatchEvent(new CustomEvent('dc:palette', { detail: text }));

/** Debajo de los buscadores de cada sección: lo mismo, pero en todo el Centro. */
export function FindAll({ q }: { q: string }) {
  if (!q.trim()) return null;
  return <button type="button" className="btn ghost small find-all" onClick={() => openSearch(q.trim())}>Buscar «{q.trim()}» en todo tu Centro</button>;
}

/** Buscador general: todo lo tuyo y todas las pantallas. Se abre desde la barra de cada sección, con ⌘K / Ctrl+K o con el evento `dc:palette`. */
export function Palette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const [data, setData] = useState<{ hits: Hit[]; missing: string[] } | null>(null);
  const nav = useNavigate();
  const { pathname } = useLocation();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const show = (e?: Event) => {
      const text = (e as CustomEvent<unknown> | undefined)?.detail;
      setQ(typeof text === 'string' ? text : '');
      setIdx(0);
      setOpen(true);
    };
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        show();
      } else if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('dc:palette', show);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('dc:palette', show);
      window.removeEventListener('keydown', key);
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    input.current?.focus();
    let live = true;
    void loadIndex().then((d) => live && setData(d));
    return () => {
      live = false;
    };
  }, [open]);

  const typed = q.trim() !== '';
  const { list, near, more } = useMemo(() => search(data?.hits ?? [], q, pathname), [q, data, pathname]);

  if (!open) return null;

  const go = (h: Hit) => {
    setOpen(false);
    nav(h.to, { state: h.find ? { find: h.find } : null });
  };

  return (
    <div className="pal-back" onClick={() => setOpen(false)}>
      <div className="pal" role="dialog" aria-modal="true" aria-label="Buscar en todo tu Centro" onClick={(e) => e.stopPropagation()}>
        <input
          ref={input}
          type="search"
          value={q}
          placeholder="Busca un video, guion, marca, factura…"
          aria-label="Buscar en todo tu Centro"
          onChange={(e) => {
            setQ(e.target.value);
            setIdx(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setIdx((i) => Math.min(list.length - 1, i + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setIdx((i) => Math.max(0, i - 1));
            } else if (e.key === 'Enter' && list[idx]) go(list[idx]);
          }}
        />
        <div className="pal-list">
          {typed && data && near && list.length > 0 && <p className="muted pal-note">No hay nada con todas esas palabras. Lo más parecido:</p>}
          {list.map((h, i) => (
            <button key={h.key} type="button" className={`pal-item${i === idx ? ' on' : ''}`} onClick={() => go(h)}>
              <span>
                <b>{h.title}</b>
                {typed && h.group !== 'Pantallas' && snippet(h, q) && <i>{snippet(h, q)}</i>}
              </span>
              <small>{typed ? h.group : h.sub}</small>
            </button>
          ))}
          {typed && !data && <p className="muted">Buscando…</p>}
          {data && list.length === 0 && <p className="muted">Nada coincide con «{q.trim()}».</p>}
          {typed && data && more > 0 && <p className="muted pal-note">Hay {more} más. Escribe otra palabra para acercarte.</p>}
          {typed && data && data.missing.length > 0 && <p className="muted pal-note">No pude revisar: {data.missing.join(', ')}. Cierra y prueba otra vez.</p>}
        </div>
        <button type="button" className="btn ghost small" onClick={() => setOpen(false)}>
          Cerrar
        </button>
      </div>
    </div>
  );
}
