import { TYPE_NAME, usePieceType, type PieceType } from '../lib/piecetype';
import './typetag.css';

const ICON: Record<PieceType, string> = {
  reel: 'M4 4h16v16H4zM10 8.5l6 3.5-6 3.5z',
  post: 'M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4',
  carrusel: 'M7 4h10v16H7zM3 7v10M21 7v10',
  slideshow: 'M7 4h10v16H7zM3 7v10M21 7v10'
};

/** «Reel», «Post» o «Carrusel» junto al nombre de una pieza. */
export function TypeTag({ id, title }: { id?: string | null; title: string }) {
  const t = usePieceType()({ id, title });
  if (!t) return null;
  return (
    <span className={`tt tt-${t}`}>
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={ICON[t]} /></svg>
      {TYPE_NAME[t]}
    </span>
  );
}
