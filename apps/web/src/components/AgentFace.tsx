export type AgentId = 'alma' | 'maya' | 'cleo' | 'nova' | 'vera';
export const AGENTS: { id: AgentId; name: string; role: string; does: string }[] = [
  { id: 'alma', name: 'Alma', role: 'Estratega creativa', does: 'Investiga y escribe el brief' },
  { id: 'maya', name: 'Maya', role: 'Guionista', does: 'Escribe el guion y el caption' },
  { id: 'cleo', name: 'Cleo', role: 'Diseñadora', does: 'Prepara la portada y el carrusel' },
  { id: 'nova', name: 'Nova', role: 'Productora de video', does: 'Arma las tomas y la edición' },
  { id: 'vera', name: 'Vera', role: 'Alianzas con marcas', does: 'Busca marcas y redacta el pitch' }
];

/** La foto de cada agente (elegidas por Dailin): 256 px, en public/equipo. */
export function AgentFace({ id, size = 56 }: { id: AgentId; size?: number }) {
  return <img src={`${import.meta.env.BASE_URL}equipo/${id}.webp`} width={size} height={size} alt="" decoding="async" className="ag-face" />;
}
