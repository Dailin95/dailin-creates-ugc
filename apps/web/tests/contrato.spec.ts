import { expect, test } from '@playwright/test';
import { buildSnapshot, contractVars, CONTRACTS, CTYPE, CTYPES, type ContractDoc } from '../../../supabase/functions/pay/contracts';
import type { Biz } from '../../../supabase/functions/pay/mail';
import { fake, watch } from './fake';

const biz = { legalName: 'Nombre Largo De Prueba Rodriguez', email: 'correo-de-prueba@example.com' } as Biz;
const doc = (lang: 'es' | 'en', ctype: (typeof CTYPES)[number], more = {}): ContractDoc => ({
  number: 'C-0000-001', lang, title: null, currency: 'USD', issued_on: '2026-01-02',
  data: { ...CTYPE[ctype].defaults, ctype, items: [{ desc: '3 videos', qty: 1, price: 300 }], product: 'crema', client: { company: 'Marca Prueba', email: 'un-correo-bastante-largo-de-prueba@example.com' }, revisions: 1, deliveryDays: 10, rawFootage: true, killFee: 50, ...more }
});

test('un solo plazo de entrega y el resto se paga ese mismo día', () => {
  for (const t of ['project', 'ads'] as const) {
    const es = buildSnapshot(doc('es', t), biz, CONTRACTS[t].es).clauses;
    const text = es.map((c) => c.p).join('\n');
    expect(text).toContain('el resto se paga el mismo día en que la Creadora entrega todo el contenido');
    expect(text.match(/\d+ días hábiles/g)).toEqual(['10 días hábiles']);
    expect(text).not.toMatch(/dentro de (7|15|0) días/);
    const en = buildSnapshot(doc('en', t), biz, CONTRACTS[t].en).clauses.map((c) => c.p).join('\n');
    expect(en).toContain('the balance is due the same day Creator delivers all the content');
    expect(en).not.toMatch(/within (7|15|0) days/);
  }
  expect(contractVars(doc('es', 'project', { deposit: 0 }), biz).pago).toBe('El total se paga el mismo día en que la Creadora entrega todo el contenido.');
  expect(contractVars(doc('es', 'project', { netDays: 1 }), biz).pago).toContain('dentro de 1 día después de la entrega');
  expect(contractVars(doc('es', 'monthly'), biz).dias_pago).toBe('5');
});

for (const width of [390, 820]) {
  test(`el contrato firmado cabe y las firmas no se montan (${width})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 844 });
    await fake(context, {});
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    const contract = { ...buildSnapshot(doc('es', 'project'), biz, CONTRACTS.project.es), sent: '2026-01-02T15:00:00Z' };
    await context.route('**/functions/v1/pay', (r) => (r.request().method() === 'OPTIONS' ? r.fulfill({ status: 200, headers: cors, body: 'ok' })
      : r.fulfill({ status: 200, headers: cors, json: { contract, hash: 'x', signed: { name: 'Otra Persona De Prueba', at: '2026-01-02T16:00:00Z' }, marked: true } })));
    const errs = watch(page);
    await page.goto('/contrato/prueba');
    await expect(page.locator('.dp-sign i')).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const apart = (sel: string) => page.locator(sel).evaluateAll((els) => {
      const [a, b] = els.map((e) => { const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom }; });
      return a.r <= b.l || a.b <= b.t;
    });
    expect(await apart('.dp-sign > div')).toBe(true);
    expect(await apart('.dp-party')).toBe(true);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/contrato-${width}.png`, fullPage: true });
    if (process.env.SHOT && width === 390) { await page.evaluate(() => document.body.classList.add('printing-doc')); await page.pdf({ path: `${process.env.SHOT}/contrato.pdf`, preferCSSPageSize: true }); }
    expect(errs).toEqual([]);
  });
}
