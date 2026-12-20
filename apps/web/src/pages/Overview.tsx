import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';

type Counts = { brands: number; opportunities: number; campaigns: number; receivable: number };

async function count(table: string): Promise<number> {
  const { count: c } = await supabase.from(table).select('id', { count: 'exact', head: true });
  return c ?? 0;
}

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}

export function Overview() {
  const [c, setC] = useState<Counts | null>(null);

  useEffect(() => {
    (async () => {
      const [brands, opportunities, campaigns] = await Promise.all([count('brands'), count('opportunities'), count('campaigns')]);
      const tx = await supabase.from('transactions').select('amount').eq('kind', 'income').eq('status', 'pending');
      const receivable = ((tx.data as { amount: number }[] | null) ?? []).reduce((s, r) => s + Number(r.amount), 0);
      setC({ brands, opportunities, campaigns, receivable });
    })();
  }, []);

  const v = (n: number | undefined) => (n === undefined ? '…' : String(n));
  const money = c ? '$' + c.receivable.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '…';

  return (
    <>
      <h1 className="display">
        {greeting()}, <i>Dailin</i>
      </h1>
      <p className="lead">
        {c && c.brands === 0
          ? 'Aún no hay datos. Empieza registrando tu primera marca.'
          : 'Tu negocio UGC en un solo lugar.'}
      </p>
      <div className="grid">
        <Link to="/centro/marcas" className="tile butter">
          <b>Marcas</b>
          <span className="big">{v(c?.brands)}</span>
          <small>{c?.brands === 0 ? 'Registra la primera' : 'En tu CRM'}</small>
        </Link>
        <div className="tile pink">
          <b>Postulaciones</b>
          <span className="big">{v(c?.opportunities)}</span>
          <small>Módulo pronto</small>
        </div>
        <div className="tile sage">
          <b>Campañas</b>
          <span className="big">{v(c?.campaigns)}</span>
          <small>Módulo pronto</small>
        </div>
        <div className="tile sky">
          <b>Por cobrar</b>
          <span className="big">{money}</span>
          <small>Módulo pronto</small>
        </div>
      </div>
    </>
  );
}
