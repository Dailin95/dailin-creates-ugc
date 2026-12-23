import './kindicon.css';

/** Ícono de cada tarea del calendario. Con `on` se mueve: la cámara graba, la tijera corta, el avión sale. */
export function KindIcon({ kind, on = false }: { kind: string; on?: boolean }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <span className={`ki ki-${kind}${on ? ' on' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" width="24" height="24" {...p}>
        {kind === 'shoot' ? (
          <><g className="cam"><rect x="2" y="6.5" width="13.5" height="11" rx="3" /><path d="M15.5 11l6-3.2v8.4l-6-3.2" /></g><circle className="rec" cx="8.7" cy="12" r="2.3" fill="currentColor" stroke="none" /></>
        ) : kind === 'edit' ? (
          <><g className="b1"><circle cx="6" cy="17.5" r="2.6" /><path d="M7.9 15.7L19.5 5" /></g><g className="b2"><circle cx="6" cy="6.5" r="2.6" /><path d="M7.9 8.3L19.5 19" /></g></>
        ) : kind === 'post' ? (
          <g className="fly"><path d="M21.5 2.5L10.5 13.5M21.5 2.5l-7 19-4-8-8-4z" /></g>
        ) : kind === 'late' ? (
          <><circle cx="12" cy="12" r="9" /><path className="hand" d="M12 12V6.5" /><path d="M12 12l3.5 2" /></>
        ) : kind === 'money' ? (
          <><circle cx="12" cy="12" r="9" /><path d="M12 6.5v11M15 9.2c-.6-1-1.7-1.4-3-1.4-1.7 0-3 .8-3 2.1 0 3 6 1.3 6 4.2 0 1.3-1.3 2.1-3 2.1-1.4 0-2.5-.5-3.1-1.5" /></>
        ) : kind === 'inq' || kind === 'opp' || kind === 'brands' ? (
          <><rect x="2.5" y="5" width="19" height="14" rx="3" /><path d="M3.5 7l8.5 6 8.5-6" /></>
        ) : kind === 'team' ? (
          <path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M16 3.2a4 4 0 0 1 0 7.6M22 21v-2a4 4 0 0 0-3-3.9" />
        ) : (
          <><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><path className="tick" d="M8 12.3l2.8 2.8L16.2 9.5" /></>
        )}
      </svg>
    </span>
  );
}
