import { useEffect, useState } from 'react';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
/** Botón redondo de reproducir y el tiempo, leídos del reproductor real. */
export function PlayBar({ now, playing, total, disabled, onToggle }: { now: () => number; playing: () => boolean; total: number; disabled: boolean; onToggle: () => void }) {
  const [s, setS] = useState({ t: 0, on: false });
  useEffect(() => {
    const id = setInterval(() => {
      const t = Math.floor(now());
      const on = playing();
      setS((x) => (x.t === t && x.on === on ? x : { t, on }));
    }, 120);
    return () => clearInterval(id);
  });
  return (
    <div className="pb">
      <button type="button" className="pb-play" disabled={disabled} onClick={onToggle} aria-label={s.on ? 'Pausar' : 'Reproducir'}>
        <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">{s.on ? <path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" /> : <path d="M8 5v14l11-7z" />}</svg>
      </button>
      <span className="pb-time">{clock(s.t)} <i>/ {clock(total)}</i></span>
    </div>
  );
}
