import { expect, test } from '@playwright/test';
import { quoteUrl, readOffer, reviewOf } from '../src/lib/offer';
import { askText, judge, rulesOf, type Review } from '../src/lib/review';
import { fake, watch, type Tables } from './fake';

// Reglas y precios de prueba, no los reales.
const rules = rulesOf({ quote: { usage: 20, raw: 10 }, rules: { revisions: 2, deliveryDays: 7, deposit: 40 } });
const of = (r: Review, key: string, base: number | null = 200) => judge(r, rules, base).find((c) => c.key === key);

test('compara con sus reglas: para siempre, exclusividad sin pago, revisiones y cobro', () => {
  expect(of({ ads: { kind: 'si', forever: true } }, 'anuncios')).toMatchObject({ level: 'alto', on: true });
  expect(of({ ads: { kind: 'si', forever: true, owns: true } }, 'anuncios')?.ask?.en).toContain('transfer of ownership');
  expect(of({ ads: { kind: 'si', forever: true, paid: true } }, 'anuncios')?.level).toBe('ojo');
  // 6 meses = dos veces su % : 200 × 40 % = 80.
  expect(of({ ads: { kind: 'si', days: 180 } }, 'anuncios')?.ask?.es).toContain('$80');
  expect(of({ ads: { kind: 'si', days: 180 } }, 'anuncios', null)?.ask?.es).toContain('40%');
  // Más de un año sin pago: se pide un límite, no un porcentaje enorme.
  expect(of({ ads: { kind: 'si', days: 730 } }, 'anuncios')?.ask).toEqual(of({ ads: { kind: 'si', forever: true } }, 'anuncios')?.ask);
  expect(of({ ads: { kind: 'no' } }, 'anuncios')?.level).toBe('bien');
  expect(of({ exclusive: { kind: 'si', days: 14 } }, 'exclusiva')?.level).toBe('alto');
  expect(of({ exclusive: { kind: 'si', days: 14, paid: true } }, 'exclusiva')?.level).toBe('bien');
  expect(['revisiones', 'cobro', 'anuncios'].map((k) => of({}, k)?.level)).toEqual(['falta', 'falta', 'falta']);
  expect([1, 3, null].map((n) => of({ revisions: { n } }, 'revisiones')?.level)).toEqual(['bien', 'ojo', 'ojo']);
  expect([of({ pay: { upfront: 50 } }, 'cobro')?.level, of({ pay: { days: 60 } }, 'cobro')?.on, of({ pay: { days: 7, text: 'Cada semana' } }, 'cobro')?.on]).toEqual(['bien', true, false]);
  expect(of({ raw: {} }, 'bruto')?.ask?.en).toContain('$20');
  expect(askText([{ es: 'a', en: 'b' }], 'en', 'Lumen', true)).not.toContain('Before I sign');
});

const TEXT = `Creator grants Company a non-exclusive, royalty-free license to use the Deliverables. The license for use in paid advertising is perpetual. Two rounds of revisions are included. Creator will not create or promote content for a competitor for 60 days. Either party may end this Agreement at any time, with or without cause. A breach results in a $500 penalty. Fixed compensation paid every 7 days.`;
test('lee un contrato: el permiso «no exclusivo» no es exclusividad', () => {
  const r = reviewOf(readOffer(TEXT));
  expect(r.ads).toMatchObject({ kind: 'si', forever: true, paid: false });
  expect(r.exclusive).toMatchObject({ kind: 'si', days: 60, paid: false });
  expect([r.revisions?.n, r.pay?.days, r.exit?.ok, r.other?.length]).toEqual([2, 7, true, 1]);
  expect(reviewOf(readOffer('Company gets a non-exclusive license.')).exclusive).toBeUndefined();
  expect(reviewOf(readOffer('Company shall not use any Deliverable in paid advertising. The license for organic channels is perpetual.')).ads?.kind).toBe('no');
  expect(quoteUrl('o1', { ads: { kind: 'si', days: 180 }, raw: {} }, 3)).toBe('/centro/cotizar?opp=o1&q=3&m=6&raw=1');
});

/** Un PDF mínimo con texto, hecho a mano. */
function pdf(lines: string[]): Buffer {
  const body = `BT /F1 12 Tf 50 740 Td ${lines.map((l) => `(${l.replace(/[()\\]/g, '\\$&')}) Tj 0 -16 Td`).join(' ')} ET`;
  const objs = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>', `<</Length ${body.length}>>stream\n${body}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  let out = '%PDF-1.4\n';
  const at = objs.map((o, i) => { const p = out.length; out += `${i + 1} 0 obj${o}endobj\n`; return p; });
  const x = out.length;
  out += `xref\n0 6\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}

const B = 'ccccccc1-0000-4000-8000-000000000000';
const O = 'bbbbbbb1-0000-4000-8000-000000000000';
const review: Review = { signed: true, closed: true, ads: { kind: 'si', forever: true, said: 'The license is perpetual.' }, exclusive: { kind: 'si', days: 90, who: 'apps de idiomas' }, pay: { days: 7, text: 'Cada semana' }, exit: { text: 'Con aviso de 48 horas', ok: true }, other: [{ what: 'Multa de $500 por falta.', hard: true }] };
const DATA = (): Tables => ({
  brands: [{ id: B, name: 'Lumen', category: null, website: null, stage: 'contacted', notes: null }],
  contracts: [{ id: 'k1', title: 'SideShift · Lumen Creators', status: 'sent', external_status: 'pending', signed_on: '2026-12-20', usage_terms: '$25/video', brand_id: B, brand: { name: 'Lumen' }, review }],
  opportunities: [{ id: O, title: 'Oferta', source: 'Correo', url: null, status: 'applied', deadline: null, offered_rate: null, currency: 'USD', notes: '', offer: { text: 'Pay is $400 total for 3 videos.\nPaid usage for 180 days.' }, brand_id: B, created_at: '2026-12-20T00:00:00Z', brand: { name: 'Lumen' } }],
  settings: [{ owner_id: 'x', business: { quote: { usage: 20, raw: 10 }, rules: { revisions: 2, deliveryDays: 7, deposit: 40 } } }],
  rate_cards: [{ id: 'r1', name: '1 video UGC vertical', base_rate: 100, currency: 'USD', inputs: { en: '1 vertical UGC video', order: 1 } }]
});
for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 850]] as const) {
  test(`contratos: reglas, revisión en la ficha y PDF (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, DATA());
    const errs = watch(page);
    const fits = async () => expect(await page.evaluate(() => [...document.querySelectorAll('.main *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && !e.closest('.of-tabs, .hub-tabs, [role=tablist], nav') && (e.closest('.cr, .cr-rules, .cr-list, .of-pdf')) && (r.left < -1 || r.right > innerWidth + 1); }).map((e) => e.className))).toEqual([]);
    await page.goto('/centro/contratos');
    await expect(page.getByText('2 revisiones · 7 días hábiles · 40% de anticipo')).toBeVisible();
    const row = page.locator('.cr-list a');
    await expect(row).toContainText('3 cuidados');
    await fits();
    const saved: Record<string, unknown>[] = [];
    page.on('request', (r) => { if (/rest\/v1\/settings/.test(r.url()) && r.method() === 'PATCH') saved.push(r.postDataJSON()); });
    await page.getByRole('button', { name: 'Cambiar' }).click();
    await page.getByLabel('Anticipo (%)').fill('60');
    await fits();
    await page.getByRole('button', { name: 'Guardar reglas' }).click();
    await expect.poll(() => saved.length).toBe(1);
    expect(saved[0]).toMatchObject({ business: { quote: { usage: 20, raw: 10 }, rules: { revisions: 2, deliveryDays: 7, deposit: 60 } } });
    await row.click();
    const cr = page.locator('.cr');
    await cr.getByRole('button', { name: /Comparado con tus reglas/ }).click();
    await expect(cr).toContainText('Este ya lo firmaste');
    await expect(cr.locator('.of-check').first()).toHaveClass(/alto/);
    await cr.getByText('Preguntarle a la marca', { exact: true }).click();
    await expect(cr.locator('.of-mail')).toContainText('3 months');
    await cr.getByRole('button', { name: 'Español' }).click();
    await expect(cr.locator('.of-mail')).toContainText('La exclusividad la cobro aparte');
    await fits();

    // La oferta con 6 meses de anuncios abre el cotizador ya lleno.
    await page.goto(`/centro/ofertas?o=${O}`);
    await page.locator('input[type=file]').setInputFiles({ name: 'contrato.pdf', mimeType: 'application/pdf', buffer: pdf(['Fee: $300 total for 3 videos.', 'The brand may use the videos in paid ads in perpetuity.', 'Payment is made within 45 days after approval.']) }).catch(() => undefined);
    await page.getByText('Corregir o cambiar el texto').click();
    await expect(page.getByLabel('Lo que te escribieron')).toHaveValue(/in perpetuity/, { timeout: 15_000 });
    await page.getByRole('link', { name: 'Cotizar lo que piden' }).click();
    await expect(page.getByRole('button', { name: '6 meses' })).toHaveAttribute('aria-pressed', 'true');
    // 3 × 100 + 40 % por seis meses.
    await expect(page.locator('.cz-total strong')).toHaveText(/420\.00/);
    await expect(page.locator('.cz-terms')).toContainText('2 revisiones');
    expect(errs).toEqual([]);
  });
}
test('un contrato sin firmar es lo primero que toca en la ficha', async ({ page, context }) => {
  const d = DATA();
  d.contracts[0] = { ...d.contracts[0], external_status: 'received', review: { ...review, signed: false } };
  await fake(context, d);
  await page.goto(`/centro/marcas/${B}`);
  await expect(page.getByRole('heading', { name: 'Revisa el contrato antes de firmar' })).toBeVisible();
  await page.getByRole('link', { name: 'Ver la revisión' }).click();
  await expect(page.locator('.cr .of-checks')).toBeVisible();
  await expect(page.getByText('Pedir cambios')).toBeVisible();
});
