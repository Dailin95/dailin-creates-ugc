import type { ReactNode } from 'react';

export type AgentId = 'alma' | 'maya' | 'cleo' | 'nova' | 'vera';
export const AGENTS: { id: AgentId; name: string; role: string; does: string }[] = [
  { id: 'alma', name: 'Alma', role: 'Estratega creativa', does: 'Investiga y escribe el brief' },
  { id: 'maya', name: 'Maya', role: 'Guionista', does: 'Escribe el guion y el caption' },
  { id: 'cleo', name: 'Cleo', role: 'Diseñadora', does: 'Prepara la portada y el carrusel' },
  { id: 'nova', name: 'Nova', role: 'Productora de video', does: 'Arma las tomas y la edición' },
  { id: 'vera', name: 'Vera', role: 'Alianzas con marcas', does: 'Busca marcas y redacta el pitch' }
];

const SKIN: Record<AgentId, string> = { alma: '#F2C3A0', maya: '#8D5A3B', cleo: '#F6D3B8', nova: '#C98B62', vera: '#E3A981' };
const BG: Record<AgentId, string> = { alma: '#F6D66B', maya: '#F4B6D2', cleo: '#B9C8F0', nova: '#C9B5F5', vera: '#B7C77A' };
const INK = '#1B2350';

const HAIR: Record<AgentId, ReactNode> = {
  alma: <path d="M15 40c-3-20 7-29 17-29s20 9 17 29c-3 8-6 9-8 9V31c-7 1-13-1-17-6-1 4-3 6-4 7v17c-2 0-4-1-5-9z" fill="#5A3320" />,
  maya: <path d="M12 32a20 20 0 1 1 40 0c0 5-3 8-6 8 1-6-1-12-4-14-6 3-14 3-20 0-3 2-5 8-4 14-3 0-6-3-6-8z" fill="#24160F" />,
  cleo: <path d="M17 44V29c0-10 7-16 15-16s15 6 15 16v15h-6V29H23v15z" fill="#E4577F" />,
  nova: <g fill="#2B1B3F"><circle cx="32" cy="10" r="7" /><path d="M17 34c-1-12 6-19 15-19s16 7 15 19c-3-5-6-8-9-10-6 2-14 3-21 10z" /></g>,
  vera: <path d="M16 38c-3-16 5-26 17-26 11 0 18 9 15 26-3-3-4-8-5-13-8 0-14-2-18-5-2 6-6 11-9 18z" fill="#A8562A" />
};
const EXTRA: Record<AgentId, ReactNode> = {
  alma: <path d="M51 9l1.8 4.2L57 15l-4.2 1.8L51 21l-1.8-4.2L45 15l4.2-1.8z" fill="#fff" stroke={INK} strokeWidth="1.4" />,
  maya: <path d="M46 47l9-13 4 3-9 13-5 2z" fill="#fff" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />,
  cleo: <g fill="none" stroke={INK} strokeWidth="1.8"><circle cx="26" cy="33" r="4.6" /><circle cx="38" cy="33" r="4.6" /><path d="M30.6 33h2.8" /></g>,
  nova: <g><path d="M18 33a14 14 0 0 1 28 0" fill="none" stroke={INK} strokeWidth="2.4" /><rect x="14.5" y="31" width="6" height="9" rx="3" fill={INK} /><rect x="43.5" y="31" width="6" height="9" rx="3" fill={INK} /></g>,
  vera: <g fill="#fff" stroke={INK} strokeWidth="1.6" strokeLinejoin="round"><rect x="43" y="44" width="15" height="11" rx="2" /><path d="M43 45l7.5 5.5L58 45" fill="none" /></g>
};

export function AgentFace({ id, size = 56 }: { id: AgentId; size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className="ag-face">
      <defs><clipPath id={`ag-${id}`}><rect width="64" height="64" rx="18" /></clipPath></defs>
      <g clipPath={`url(#ag-${id})`}>
        <rect width="64" height="64" fill={BG[id]} />
        <path d="M12 66c0-13 8-19 20-19s20 6 20 19z" fill={INK} />
        <rect x="27" y="41" width="10" height="10" rx="4" fill={SKIN[id]} />
        <ellipse cx="32" cy="33" rx="12.5" ry="13.5" fill={SKIN[id]} />
        {HAIR[id]}
        <circle cx="26.5" cy="33.5" r="1.7" fill={INK} /><circle cx="37.5" cy="33.5" r="1.7" fill={INK} />
        <path d="M27.5 39.5q4.5 4 9 0" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
        {EXTRA[id]}
      </g>
    </svg>
  );
}
