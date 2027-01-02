import { useCallback, useMemo, useState } from 'react';
import { BASE, cardMail, keyOf, STEPS, type Lang } from '../../../../supabase/functions/tarjetas/correos';
import type { Look, Mails } from '../../../../supabase/functions/_shared/promail';
import { mailFile, MailPlan, type MailStep } from '../components/MailPlan';
import { supabase } from '../lib/supabase';

export type Buyer = { status: string; news?: boolean; steps?: number };
/** Los correos de Card Studio, en el idioma en que compró cada clienta. */
export function TarjetasCorreos({ orders, open, price }: { orders: Buyer[]; open: boolean; price: number }) {
  const [lang, setLang] = useState<Lang>('es');
  const steps = useMemo<MailStep[]>(() => STEPS.map((s, n) => ({ key: keyOf(n, lang), n: String(n), when: s.when, goal: s.goal, def: s[lang], always: n === 0, sent: n ? orders.filter((o) => (o.steps ?? 0) >= n).length : 0, wait: n === 2 && !open ? 'Espera a que abras la venta.' : '' })), [lang, orders, open]);
  const render = useCallback((k: string, mails: Mails, look: Look, address: string) => cardMail(parseInt(k, 10), { id: '00000000', title: lang === 'en' ? 'Happy birthday Ana' : 'Feliz cumpleaños Ana', token: '', lang, amount_cents: price, currency: 'USD', is_free: false }, { mails, look, address, file: mailFile }), [lang, price]);
  const test = useCallback(async (k: string) => {
    const { data, error } = await supabase.functions.invoke('tarjetas', { body: { action: 'mail-test', n: parseInt(k, 10), lang } });
    if (error) throw error;
    return (data as { to: string }).to;
  }, [lang]);
  const ready = orders.filter((o) => o.status === 'paid' && o.news && (o.steps ?? 0) < 2).length;
  return (
    <>
      <div className="vi-seg pg-tabs" role="group" aria-label="Idioma del correo">
        {(['es', 'en'] as const).map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>{l === 'es' ? 'En español' : 'En inglés'}</button>)}
      </div>
      <MailPlan
        table="card_shop" flag="follow" base={BASE} steps={steps} render={render} test={test}
        about={{
          on: 'El enlace de la tarjeta sale al comprar. Los otros dos salen solos a quien los pidió al comprar.',
          off: 'El enlace de la tarjeta sale siempre, porque es lo que compró. Los otros dos empiezan a salir cuando enciendas el plan, solo a quien los pidió al comprar.',
          ask: `Los dos correos de seguimiento empiezan a salir solos a quien los pidió al comprar (hoy: ${ready}). ¿Lo enciendo?`
        }}
        hint="{tarjeta} se cambia solo por el título de su tarjeta."
      />
    </>
  );
}
