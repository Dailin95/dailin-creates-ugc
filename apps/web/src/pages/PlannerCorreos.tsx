import { useCallback, useEffect, useMemo, useState } from 'react';
import { BASE, PLAN, planMail, SALE_STEP, type Look, type Mails } from '../../../../supabase/functions/planner/marketing';
import { mailFile, MailPlan, type MailStep } from '../components/MailPlan';
import { supabase } from '../lib/supabase';
import type { Person } from './PlannerGente';

/** El plan de correos para la lista del planner gratis. */
export function PlannerCorreos({ all }: { all: Person[] }) {
  const [sale, setSale] = useState(false);
  useEffect(() => void supabase.from('center_shop').select('is_open').maybeSingle().then(({ data }) => setSale((data as { is_open?: boolean } | null)?.is_open === true)), []);
  const steps = useMemo<MailStep[]>(() => PLAN.map((s, i) => ({ key: String(i + 1), n: String(i + 1), when: s.when, goal: s.goal, def: s.text, sent: all.filter((p) => p.sent?.includes(i + 1)).length, wait: i + 1 === SALE_STEP && !sale ? 'Espera a que abras la venta de Mi Centro.' : '' })), [all, sale]);
  const render = useCallback((k: string, mails: Mails, look: Look, address: string) => planMail(Number(k), mails, look, { name: 'Nombre', bye: 'https://creates.thelaunchera.com', address, file: mailFile }), []);
  const test = useCallback(async (k: string) => {
    const { data, error } = await supabase.functions.invoke('planner', { body: { action: 'mail-test', n: Number(k) } });
    if (error) throw error;
    return (data as { to: string }).to;
  }, []);
  const ready = all.filter((p) => p.verified_at && p.news).length;
  return (
    <MailPlan
      table="planner_marketing" flag="is_on" base={BASE} steps={steps} render={render} test={test}
      about={{
        on: 'Cada mañana sale el correo que le toca a cada persona. Uno a la vez, y solo a quien los pidió.',
        off: 'Cuatro correos que salen solos, en orden, a quien entró al planner y pidió tus novedades. Léelos, pon tu logo y tu foto, y enciéndelo.',
        ask: `Los correos empiezan a salir solos, uno por persona y en orden, a quien los pidió (hoy: ${ready}). El primero sale mañana a las 10:20 a. m. o después. ¿Lo enciendo?`
      }}
      hint="{nombre} se cambia solo por el nombre de cada persona. Si no lo puso, no sale nada."
    />
  );
}
