import { useCallback, useMemo } from 'react';
import { BASE, saleMail, STEPS } from '../../../../supabase/functions/venta/correos';
import type { Look, Mails } from '../../../../supabase/functions/_shared/promail';
import { mailFile, MailPlan, type MailStep } from '../components/MailPlan';
import { supabase } from '../lib/supabase';

export type Buyer = { status: string; news: boolean; steps: number };
/** Los correos de «Mi Centro»: la bienvenida con su acceso y los tres de seguimiento. */
export function VentaCorreos({ orders, price }: { orders: Buyer[]; price: number }) {
  const steps = useMemo<MailStep[]>(() => STEPS.map((s, n) => ({ key: String(n), n: String(n), when: s.when, goal: s.goal, def: s.text, always: n === 0, sent: n ? orders.filter((o) => o.steps >= n).length : 0 })), [orders]);
  const render = useCallback((k: string, mails: Mails, look: Look, address: string) => saleMail(Number(k), { id: '00000000', email: 'ejemplo@correo.com', name: 'Nombre', token: '', amount_cents: price, currency: 'USD', is_free: false }, { mails, look, address, file: mailFile }), [price]);
  const test = useCallback(async (k: string) => {
    const { data, error } = await supabase.functions.invoke('venta', { body: { action: 'preview', send: Number(k) } });
    if (error) throw error;
    return (data as { to: string }).to;
  }, []);
  const ready = orders.filter((o) => o.status === 'paid' && o.news && o.steps < 3).length;
  return (
    <MailPlan
      table="center_shop" flag="follow" base={BASE} steps={steps} render={render} test={test}
      about={{
        on: 'La bienvenida sale al comprar. Los otros tres salen solos, uno a la vez, a quien los pidió al comprar.',
        off: 'La bienvenida sale siempre, porque es su acceso. Los otros tres empiezan a salir cuando enciendas el plan, solo a quien los pidió al comprar.',
        ask: `Los tres correos de seguimiento empiezan a salir solos a quien los pidió al comprar (hoy: ${ready}). ¿Lo enciendo?`
      }}
      hint="{nombre} se cambia solo por su nombre y {correo} por el correo con que compró."
    />
  );
}
