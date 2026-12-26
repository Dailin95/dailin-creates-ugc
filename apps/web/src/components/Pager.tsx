import { useEffect, useState } from 'react';
import './pager.css';

/** Dónde se quedó cada lista: al abrir algo y volver, sigues en la misma página. */
const left = new Map<string, number>();
/** Una lista por páginas: la pantalla no crece hacia abajo. En el teléfono caben 5; en pantallas grandes, 8. */
export function usePages<T>(list: T[], key: string, size = window.innerWidth < 700 ? 5 : 8) {
  const [page, go] = useState(left.get(key) ?? 0);
  useEffect(() => go(left.get(key) ?? 0), [key]);
  const setPage = (n: number) => { left.set(key, n); go(n); };
  const last = Math.max(0, Math.ceil(list.length / size) - 1);
  const at = Math.min(page, last);
  return { shown: list.slice(at * size, (at + 1) * size), at, last, setPage };
}
export function Pager({ at, last, setPage }: { at: number; last: number; setPage: (n: number) => void }) {
  if (!last) return null;
  return (
    <nav className="pager" aria-label="Páginas">
      <button type="button" aria-label="Anteriores" disabled={at === 0} onClick={() => setPage(at - 1)}>‹</button>
      <span role="status">{at + 1} de {last + 1}</span>
      <button type="button" aria-label="Siguientes" disabled={at === last} onClick={() => setPage(at + 1)}>›</button>
    </nav>
  );
}
