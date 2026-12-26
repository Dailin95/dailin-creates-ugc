import type { ReactNode } from 'react';
import { Pager, usePages } from './Pager';

/** Una lista por páginas para usar dentro de otra pantalla: `children` pinta solo lo que se ve. */
export function Paged<T>({ list, id, size, children }: { list: T[]; id: string; size?: number; children: (shown: T[]) => ReactNode }) {
  const { shown, ...pages } = usePages(list, id, size);
  return <>{children(shown)}<Pager {...pages} /></>;
}
