import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MODULES } from '../lib/modules';
import './palette.css';

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Buscador para saltar a cualquier módulo que ya funciona. Se abre con ⌘K / Ctrl+K o con el evento `dc:palette`. */
export function Palette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const nav = useNavigate();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const show = () => {
      setQ('');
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
    if (open) input.current?.focus();
  }, [open]);

  const list = useMemo(() => {
    const t = norm(q.trim());
    return MODULES.filter((m) => m.to && norm(`${m.label} ${m.group}`).includes(t));
  }, [q]);

  if (!open) return null;

  const go = (to: string) => {
    setOpen(false);
    nav(to);
  };

  return (
    <div className="pal-back" onClick={() => setOpen(false)}>
      <div className="pal" role="dialog" aria-modal="true" aria-label="Buscar y saltar" onClick={(e) => e.stopPropagation()}>
        <input
          ref={input}
          value={q}
          placeholder="¿A dónde quieres ir?"
          aria-label="Buscar módulo"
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
            } else if (e.key === 'Enter') {
              const m = list[idx];
              if (m?.to) go(m.to);
            }
          }}
        />
        <div className="pal-list">
          {list.map((m, i) => (
            <button key={m.label} type="button" className={`pal-item${i === idx ? ' on' : ''}`} onClick={() => go(m.to as string)}>
              {m.label}
              <small>{m.group}</small>
            </button>
          ))}
          {list.length === 0 && <p className="muted">Nada coincide.</p>}
        </div>
        <button type="button" className="btn ghost small" onClick={() => setOpen(false)}>
          Cerrar
        </button>
      </div>
    </div>
  );
}
