import { expect, test } from '@playwright/test';
import { quoteProblem } from '../../../supabase/functions/pay/core';
import { quoteTerms } from '../../../supabase/functions/pay/contracts';
import { payMail, type DocRow } from '../../../supabase/functions/pay/mail';
import { fake, watch } from './fake';

// Precios de prueba, no los reales.
const card = (id: string, name: string, en: string, base_rate: number | null, order: number) => ({ id, name, base_rate, currency: 'USD', inputs: { en, order } });
const DATA = () => ({
  rate_cards: [card('a', '1 video UGC vertical (Reels o TikTok)', '1 vertical UGC video (Reels or TikTok)', 100, 1), card('b', 'Paquete de 3 videos UGC', '3 UGC video bundle', 270, 2), card('c', 'Fotos UGC de producto', 'UGC product photos', 80, 3), card('d', 'Material en bruto', 'Raw footage', null, 4)],
  settings: [{ owner_id: 'x', business: { legalName: 'Nombre de prueba', email: 'yo@example.com', logoWidth: 140, quote: { usage: 20, raw: 10 } } }],
  brands: [{ id: 'm1', name: 'Marca Prueba' }],
  brand_contacts: [{ id: 'k', brand_id: 'm1', full_name: 'Ana Prueba', email: 'ana@example.com' }],
  opportunities: [{ id: 'o1', brand_id: 'm1', notes: null }],
  documents: [{ id: 'd1', number: '' }]
});

for (const [width, height] of [[390, 844], [820, 1180], [1280, 900]] as const) {
  test(`cotizar en una pantalla y enviarla (${width})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, DATA());
    const mails: unknown[] = [];
    const saved: { method: string; body: Record<string, unknown> }[] = [];
    let fail = true;
    page.on('request', (r) => { if (/rest\/v1\/documents/.test(r.url()) && ['POST', 'PATCH'].includes(r.method())) saved.push({ method: r.method(), body: r.postDataJSON() }); });
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    await context.route('**/functions/v1/pay', (r) => {
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors, body: 'ok' });
      mails.push(r.request().postDataJSON());
      if (fail) { fail = false; return r.fulfill({ status: 502, headers: cors, json: { error: 'El correo no salió' } }); }
      return r.fulfill({ status: 200, headers: cors, json: { ok: true, to: 'ana@example.com' } });
    });
    const errs = watch(page);
    page.on('dialog', (d) => void d.accept());
    await page.goto('/centro/cotizar?opp=o1');
    const total = page.locator('.cz-total strong');
    await expect(total).toHaveText(/270\.00/);
    await expect(page.getByLabel('Correo')).toHaveValue('ana@example.com');
    await page.getByRole('checkbox', { name: /Derechos para anuncios/ }).check();
    await expect(total).toHaveText(/324\.00/);
    await page.getByRole('button', { name: 'Un video más' }).click();
    await expect(total).toHaveText(/444\.00/); // 270 + 100 + 20%
    await page.getByRole('checkbox', { name: /Material en bruto/ }).check();
    await expect(total).toHaveText(/481\.00/);
    await page.getByRole('checkbox', { name: /Fotos UGC/ }).check();
    await expect(total).toHaveText(/561\.00/);
    // Con otro precio por video no se usa el paquete.
    await page.getByLabel('Precio por video').fill('50');
    await expect(total).toHaveText(/340\.00/);
    await page.getByLabel('Precio por video').fill('100');
    await page.getByRole('button', { name: 'Un video menos' }).click();
    await page.getByRole('checkbox', { name: /Material en bruto/ }).uncheck();
    await page.getByRole('checkbox', { name: /Fotos UGC/ }).uncheck();
    await expect(total).toHaveText(/324\.00/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    if (process.env.SHOT) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.SHOT}/cz-${width}.png`, fullPage: true }); }
    await page.getByRole('button', { name: 'Ver la hoja' }).click();
    await expect(page.locator('.doc-paper')).toContainText('Derechos de uso en anuncios por 3 meses');
    if (process.env.SHOT) await page.locator('.doc-paper').screenshot({ path: `${process.env.SHOT}/cz-hoja-${width}.png` });

    const send = page.getByRole('button', { name: 'Enviar', exact: true });
    await send.click();
    await expect(page.getByText('El correo no salió')).toBeVisible();
    await send.click();
    await expect(page.getByRole('heading', { name: 'Cotización enviada' })).toBeVisible();
    // El segundo intento usa la misma cotización.
    expect(saved.map((s) => s.method)).toEqual(['POST', 'PATCH']);
    expect(saved[0].body).toMatchObject({ kind: 'quote', total: 324, brand_id: 'm1', opportunity_id: 'o1', data: { usage: 'paid90', rawFootage: false, items: [{ desc: 'Paquete de 3 videos UGC', qty: 1, price: 270 }, { price: 54 }] } });
    expect(mails).toHaveLength(2);
    expect(mails[1]).toMatchObject({ action: 'quote-send', id: 'd1' });
    expect(errs).toEqual([]);
  });
}

test('el PDF guarda la cotización y abre la impresión, y el % se recuerda', async ({ page, context }) => {
  await fake(context, DATA());
  await page.addInitScript(() => { window.print = () => { (window as unknown as { printed: string }).printed = document.querySelector('.doc-paper')?.textContent ?? ''; }; });
  const biz: Record<string, unknown>[] = [];
  page.on('request', (r) => { if (/rest\/v1\/settings/.test(r.url()) && r.method() === 'PATCH') biz.push(r.postDataJSON()); });
  await page.goto('/centro/cotizar');
  await page.getByLabel('Porcentaje: Derechos para anuncios').fill('35');
  await expect.poll(() => biz.length).toBe(1);
  expect(biz[0]).toMatchObject({ business: { legalName: 'Nombre de prueba', quote: { usage: 35, raw: 10 } } });
  await page.getByRole('button', { name: 'PDF' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { printed?: string }).printed ?? '')).toMatch(/Q-\d{4}-001/);
  // En papel solo queda la hoja, pegada al borde.
  await page.setViewportSize({ width: 700, height: 900 });
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => document.body.classList.add('printing-doc'));
  const box = await page.locator('.doc-paper').boundingBox();
  expect(box!.x).toBeLessThan(2);
  expect(box!.y).toBeLessThan(2);
  await expect(page.locator('.dp-totals')).toBeVisible();
  await expect(page.locator('.cz-total')).toBeHidden();
  if (process.env.SHOT) { await page.pdf({ path: `${process.env.SHOT}/cz.pdf`, preferCSSPageSize: true }); }
});

test('correo de la cotización: condiciones, sin botón de pago y sin mandar fechas vencidas', async ({ page }) => {
  const d = { id: 'q', owner_id: 'o', kind: 'quote', number: 'Q-2026-001', status: 'draft', lang: 'es', title: null, currency: 'USD', issued_on: '2026-12-26', due_on: '2027-01-09', emailed_at: null, data: { client: { name: 'Ana <b>', email: 'ana@example.com' }, items: [{ desc: 'Paquete de 3 videos UGC', qty: 1, price: 270 }, { desc: 'Derechos de uso en anuncios por 3 meses', qty: 1, price: 54 }], usage: 'paid90', revisions: 1, deliveryDays: 10, deposit: 50, rawFootage: false } } as unknown as DocRow;
  const m = payMail('quote', d, { legalName: 'Nombre de prueba', payment: 'Zelle secreto' }, {}, { url: 'https://x.test', terms: quoteTerms(d.data as never, 'es'), file: (p) => p });
  expect(m.subject).toContain('Q-2026-001');
  for (const t of [m.html, m.text]) { expect(t).toContain('324.00'); expect(t).toContain('90 días'); expect(t).toContain('50%'); expect(t).not.toContain('https://x.test'); expect(t).not.toContain('Zelle'); expect(t).not.toContain('Factura'); }
  expect(m.html).not.toContain('Ana <b>');
  expect(quoteProblem(d, '2026-12-26')).toBeNull();
  expect(quoteProblem(d, '2027-01-10')).toContain('fecha');
  expect(quoteProblem({ ...d, status: 'accepted' }, '2026-12-26')).toContain('aceptó');
  expect(quoteProblem({ ...d, kind: 'invoice' }, '2026-12-26')).not.toBeNull();
  if (process.env.SHOT) { await page.setViewportSize({ width: 390, height: 844 }); await page.setContent(m.html); await page.screenshot({ path: `${process.env.SHOT}/cz-correo.png`, fullPage: true }); }
});
