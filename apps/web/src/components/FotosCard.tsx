import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';

type Shot = { id: string; img: string; title: string };

/** Lo próximo de «Mi ADN visual»: las fotos que le faltan, con su referencia. Sin ADN guardado no sale. */
export function FotosCard() {
  const [d, setD] = useState<{ left: Shot[]; total: number } | null>(null);
  useEffect(() => {
    let live = true;
    void supabase.from('visual_dna').select('done,items:data->shots->items').limit(1).then(({ data }) => {
      const row = (data as unknown as { done: string[] | null; items?: Shot[] | null }[] | null)?.[0];
      if (live && row?.items?.length) setD({ left: row.items.filter((s) => !(row.done ?? []).includes(s.id)), total: row.items.length });
    });
    return () => { live = false; };
  }, []);
  if (!d || !d.left.length) return null;
  const n = d.total - d.left.length;
  return (
    <section className="card fotos" aria-label="Tus fotos nuevas">
      <div className="in-head"><h2>Tus fotos nuevas</h2><Link to="/centro/adn">Ver las {d.total}</Link></div>
      <p className="muted">{n ? `Llevas ${n} de ${d.total}. ` : ''}Hazlas con sol de ventana. Siguen estas:</p>
      <div className="fotos-row">{d.left.slice(0, 3).map((s) => <Link key={s.id} to="/centro/adn"><img src={s.img} alt="" width={420} height={560} /><span>{s.title}</span></Link>)}</div>
    </section>
  );
}
