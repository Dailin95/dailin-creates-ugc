import { me } from '../lib/yo';
import { SALE } from '../lib/edicion';

/** El nombre de la marca con su última palabra en cursiva. */
export function BrandName({ short = false }: { short?: boolean }) {
  if (!SALE) return <>Dailin <i>Creates</i>{short ? '' : ' UGC'}</>;
  const w = me().brand.split(' ');
  return w.length > 1 ? <>{w.slice(0, -1).join(' ')} <i>{w.at(-1)}</i></> : <>{w[0]}</>;
}
