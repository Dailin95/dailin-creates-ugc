import { useEffect, useRef, useState } from 'react';
import type { Block } from './Timeline';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** Tu guion con su minuto: se ilumina la frase que suena; tócala para ir ahí. */
export function ScriptList({ rows, now, onGo, onTranscribe, busy }: { rows: Block[]; now: () => number; onGo: (b: Block) => void; onTranscribe?: () => void; busy: string }) {
  const [cur, setCur] = useState(-1);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const id = setInterval(() => {
      const t = now();
      setCur(rows.findIndex((r) => t >= r.from && t < r.to));
    }, 150);
    return () => clearInterval(id);
  });
  useEffect(() => {
    const box = list.current;
    const el = box?.children[cur] as HTMLElement | undefined;
    if (box && el && box.scrollHeight > box.clientHeight) box.scrollTo({ top: el.offsetTop - box.clientHeight / 3, behavior: 'smooth' });
  }, [cur]);
  return (
    <div className="sl">
      <h2>Guion</h2>
      {rows.length === 0 && <p className="muted">Tus tomas todavía no tienen texto. Escríbelo en «Toma» o deja que lo saque de lo que dices.</p>}
      <ol ref={list}>
        {rows.map((r, i) => (
          <li key={r.key}>
            <button type="button" className={i === cur ? 'on' : ''} onClick={() => onGo(r)}>
              <small>{clock(r.from)}</small>
              <span>{r.label}</span>
            </button>
          </li>
        ))}
      </ol>
      {onTranscribe && <button type="button" className="btn ghost small" disabled={Boolean(busy)} onClick={onTranscribe}>{busy || 'Escribir lo que digo en esta toma'}</button>}
    </div>
  );
}
