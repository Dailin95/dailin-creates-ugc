import { Link } from 'react-router-dom';
import { HUBS } from '../lib/modules';

/** Cada puesto con su carpeta (dibujos de Dailin, en public/carpetas). Una por sección, sin repetir. */
export const FOLDERS: readonly (readonly [hub: string, art: string])[] = [
  ['Grabar', 'rojo'],
  ['Publicar', 'rosa'],
  ['Ideas y guiones', 'amarillo'],
  ['Galería', 'azul'],
  ['Editor de video', 'lavanda'],
  ['Carruseles y portadas', 'melocoton'],
  ['Series y piezas', 'aqua'],
  ['Marcas', 'crema'],
  ['Cobros', 'verde'],
  ['Portafolio', 'chocolate']
];

/** Mis carpetas: las secciones del Centro a un toque. Las dos de cada día salen más grandes. */
export function Folders() {
  return (
    <section className="card folds" aria-label="Mis carpetas">
      <div className="in-head"><h2>Mis carpetas</h2><Link to="/centro/mas">Ver todo</Link></div>
      <div className="folds-grid">
        {FOLDERS.filter(([l]) => HUBS.some((x) => x.label === l)).map(([label, art]) => {
          const h = HUBS.find((x) => x.label === label)!;
          return (
            <Link key={label} to={h.tabs[0].to}>
              <img src={`${import.meta.env.BASE_URL}carpetas/${art}.webp`} width={480} height={360} alt="" decoding="async" />
              <span>{label.replace(' y portadas', '')}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
