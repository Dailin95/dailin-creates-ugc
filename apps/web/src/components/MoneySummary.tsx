import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import './summary.css';

type Tx = { kind: 'income' | 'expense'; amount: number; currency: string; occurred_on: string; status: string | null };

const fmt = (n: number, cur: string) => `${n < 0 ? '-' : ''}${Math.abs(n).toLocaleString('es', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${cur}`;

// Resumen de los movimientos reales, por moneda (sin convertir). Vacío hasta que haya movimientos.
export function MoneySummary() {
  const [rows, setRows] = useState<Tx[] | null>(null);

  useEffect(() => {
    void supabase
      .from('transactions')
      .select('kind,amount,currency,occurred_on,status')
      .then(({ data }) => setRows((data ?? []) as Tx[]));
  }, []);

  if (rows === null) return null;
  if (rows.length === 0) return <div className="empty">Cuando registres tu primer ingreso o gasto, aquí verás el resumen del mes y el total.</div>;

  const month = new Date().toISOString().slice(0, 7);
  const curs = Array.from(new Set(rows.map((r) => r.currency)));
  const sum = (cur: string, f: (r: Tx) => boolean) => rows.filter((r) => r.currency === cur && f(r)).reduce((a, r) => a + (r.kind === 'income' ? r.amount : -r.amount), 0);
  const part = (cur: string, kind: Tx['kind'], f: (r: Tx) => boolean) => rows.filter((r) => r.currency === cur && r.kind === kind && f(r)).reduce((a, r) => a + r.amount, 0);

  return (
    <div className="sm-grid">
      {curs.map((c) => (
        <section key={c} className="card sm-card">
          <h3>{c}</h3>
          <div className="sm-row">
            <span>Este mes</span>
            <b>{fmt(sum(c, (r) => r.occurred_on.startsWith(month)), c)}</b>
          </div>
          <small>
            Entró {fmt(part(c, 'income', (r) => r.occurred_on.startsWith(month)), c)} · Salió {fmt(part(c, 'expense', (r) => r.occurred_on.startsWith(month)), c)}
          </small>
          <div className="sm-row">
            <span>Total</span>
            <b>{fmt(sum(c, () => true), c)}</b>
          </div>
          <small>Pendiente de cobro/pago: {fmt(rows.filter((r) => r.currency === c && r.status === 'pending').reduce((a, r) => a + (r.kind === 'income' ? r.amount : -r.amount), 0), c)}</small>
        </section>
      ))}
    </div>
  );
}
