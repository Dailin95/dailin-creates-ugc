import { expect, test } from '@playwright/test';
import { checksOf, contactOf, mineOf, readOffer, replyOf, wholePay, eachVideo } from '../src/lib/offer';
import { fake, watch, type Tables } from './fake';

const mine = mineOf([{ name: '1 video UGC vertical', base_rate: 100, inputs: { en: '1 vertical UGC video' } }, { name: 'Guion para 1 video', base_rate: 40 }, { name: 'Paquete de 3 videos UGC', base_rate: 270 }]);
const level = (text: string, key: string) => checksOf(readOffer(text), mine).find((c) => c.key === key)?.level;
const LUMEN = 'From: Jordan Lee <jordan@lumen.example>\nHi! We would love to work with you on two vertical videos for our serum. Our budget is $150 total. We would also like 90 days of paid usage at no extra cost. We ask for 60-day exclusivity in skincare. Payment is Net 45 after posting. Videos are due by January 15th. Please mention the texture and tag @lumen. Don\'t mention competitors.';

test('lee una oferta en inglés y la compara con sus precios', () => {
  const t = readOffer(LUMEN);
  expect([wholePay(t), t.videos?.value, eachVideo(t)?.[0], t.ads?.value.days, t.ads?.value.paid, t.exclusive?.value.days, t.net?.value.days, t.due?.value]).toEqual([150, 2, 75, 90, false, 60, 45, 'January 15th']);
  expect(['pago', 'anuncios', 'exclusiva', 'cobro', 'fecha'].map((k) => level(LUMEN, k))).toEqual(['ojo', 'ojo', 'alto', 'ojo', 'bien']);
  expect(contactOf(LUMEN)).toEqual({ name: 'Jordan Lee', email: 'jordan@lumen.example' });
});
test('lee notas en español, sin contar el bono ni el mínimo de retiro como pago', () => {
  const t = readOffer('PAGO\n• $20 por video, 20 videos ($400)\n• Bono: $50 al pasar 100K vistas\n• Pagan desde su app al llegar a $15');
  expect([wholePay(t), eachVideo(t)?.[0], t.videos?.value]).toEqual([400, 20, 20]);
  expect(wholePay(readOffer('• $750 al mes\n• 30 videos al mes'))).toBe(750);
  expect(readOffer('Pago solo por views: $0.50 por cada 1,000.').perThousand?.value).toBe(0.5);
});
test('avisa de estafas, uso para siempre y lo que no dice; nunca inventa', () => {
  expect(level('We pay $900 per video. To start, please send a $50 registration deposit and contact our manager on Telegram.', 'alerta')).toBe('alto');
  expect(level('We send free product in exchange for 1 video. We own all rights in perpetuity.', 'anuncios')).toBe('alto');
  const none = checksOf(readOffer('Hola, nos encantó tu contenido.'), mine);
  expect(none.every((c) => c.level === 'falta')).toBe(true);
  expect(replyOf([none[0].ask!], 'es', 'Lumen', 'Ana Ruiz').greeting).toBe('Hola Ana:');
});

const SCRIPT = 'GUION\nHoy te cuento algo de mi rutina, con calma y sin prisa.\n\nPrimero me lavo la cara.\n\nDespués me pongo el gel.\n\nPOST\nHoy mi acné salió con brillo.\nCaption: Texto del post\n\nCARRUSEL\nAntes de ponerte un parche\n\nCara lavada y bien seca. Sin crema debajo, o no se pega.\n\nUno por granito. Y déjalo quieto.\n\n¿Con brillo o transparente?\nCaption: Texto del carrusel #skincare';
const O = 'bbbbbbb1-0000-4000-8000-000000000000';
const B = 'ccccccc1-0000-4000-8000-000000000000';
const C = 'ddddddd1-0000-4000-8000-000000000000';
const opp = (id: string, title: string, status: string, offer: object, notes = '', brand: object | null = null) => ({ id, title, source: 'Correo', url: null, status, deadline: null, offered_rate: null, currency: 'USD', notes, offer, brand_id: brand ? B : null, created_at: '2026-12-20T00:00:00Z', brand });
const DATA: Tables = {
  opportunities: [opp(O, 'Oferta de Lumen', 'replied', { text: LUMEN }, '', { name: 'Lumen' }), opp('bbbbbbb2-0000-4000-8000-000000000000', 'Marca de prueba con un nombre bastante largo', 'accepted', {}, 'PAGO\n• $20 por video, 20 videos ($400)'), opp('bbbbbbb3-0000-4000-8000-000000000000', 'Sin datos', 'applied', {})],
  campaigns: [{ id: C, title: 'Lumen', status: 'planning', fee: 150, opportunity_id: O }],
  deliverables: [1, 2].map((n) => ({ id: `e${n}`, campaign_id: C, title: `Video ${n}`, status: n === 1 ? 'delivered' : 'todo', due_on: '2027-01-15' })),
  documents: [{ id: 'f1', kind: 'quote', number: 'C-001', status: 'draft', total: 200, opportunity_id: O, campaign_id: null }],
  email_drafts: [{ id: 'g1', brand_id: B, subject: 'Re: Lumen', status: 'draft', archived_at: null }],
  rate_cards: [{ id: 'r1', name: '1 video UGC vertical', base_rate: 100, currency: 'USD', inputs: { en: '1 vertical UGC video', order: 1 } }]
};
for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 850]] as const) {
  test(`ofertas: se abre, se marca qué pedir y nada se sale (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, DATA);
    const errs = watch(page);
    const fits = async () => expect(await page.evaluate(() => [...document.querySelectorAll('.of *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && !e.closest('.of-tabs') && (r.left < -1 || r.right > window.innerWidth + 1); }).map((e) => e.className || e.textContent))).toEqual([]);
    await page.goto('/centro/ofertas');
    await expect(page.getByRole('heading', { name: 'Por contestar 1' })).toBeVisible();
    await fits();
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/of-lista-${width}.png`, fullPage: true });
    await page.getByRole('button', { name: /Lumen/ }).click();
    await expect(page.getByRole('heading', { name: 'Ojo con esto' })).toBeVisible();
    await fits();
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/of-oferta-${width}.png`, fullPage: true });
    const mail = page.locator('.of-mail');
    await expect(mail).not.toContainText('$100 per video');
    await page.getByRole('checkbox', { name: /raise the rate/ }).check();
    await expect(mail).toContainText('$100 per video');
    await page.getByRole('button', { name: 'Español' }).click();
    await expect(mail).toContainText('Hola Jordan:');
    let sent: { status?: string; to_email?: string } = {};
    page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/email_drafts')) sent = r.postDataJSON(); });
    for (const t of ['Brief', 'Trabajo 1/2', 'Correos 1']) { await page.getByRole('tab', { name: t }).click(); await fits(); }
    if (process.env.SHOT) { await page.getByRole('tab', { name: 'Trabajo' }).click(); await page.screenshot({ path: `${process.env.SHOT}/of-trabajo-${width}.png`, fullPage: true }); }
    await page.getByRole('tab', { name: 'Oferta' }).click();
    await page.getByRole('button', { name: 'Guardar en Correos' }).click();
    await expect.poll(() => [sent.status, sent.to_email]).toEqual(['draft', 'jordan@lumen.example']);
    expect(errs).toEqual([]);
  });
  test(`portadas en versiones y textos del video (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, { scripts: [{ id: 's1', title: 'Parches', hook: '¿Skincare con acné?', body: SCRIPT, cta: '¿Tú lo usarías?', language: 'es' }] });
    const errs = watch(page);
    await page.goto('/centro/reutilizar');
    await page.getByText('Hacer uno a mano').click();
    await page.getByLabel('Usar un guion que ya tengo').selectOption('s1');
    await page.getByRole('button', { name: 'Crear post y carrusel' }).click();
    await page.getByText('Lo demás de este video').click();
    const cover = page.getByRole('group', { name: 'Versiones de Portada' }).getByRole('button');
    await cover.filter({ hasText: 'Degradado' }).click();
    await expect(cover.filter({ hasText: 'Degradado' })).toHaveAttribute('aria-pressed', 'true');
    const box = page.locator('.pt textarea');
    await expect(box).toHaveValue(/^Antes de ponerte un parche/);
    // Ningún texto trae palabras que no estén en su guion.
    const said = `${SCRIPT} ¿Skincare con acné? ¿Tú lo usarías? Hola Dailin`.toLowerCase();
    for (const t of ['Correo', 'LinkedIn y Facebook', 'Threads', 'Pinterest', 'Blog']) {
      await page.locator('.pt').getByRole('button', { name: t, exact: true }).click();
      expect((await box.inputValue()).toLowerCase().split(/[^\p{L}]+/u).filter((w) => w && !said.includes(w))).toEqual([]);
    }
    await box.fill('Mi blog');
    await page.waitForTimeout(300);
    await page.reload();
    await page.getByText('Lo demás de este video').click();
    await expect(cover.filter({ hasText: 'Degradado' })).toHaveAttribute('aria-pressed', 'true');
    await expect(box).toHaveValue('Mi blog');
    await page.getByRole('button', { name: 'Volver al original' }).click();
    await expect(box).toHaveValue(/^Antes de ponerte un parche/);
    if (process.env.SHOT) { await page.waitForTimeout(1200); await page.locator('.card', { hasText: 'Portada del reel' }).last().screenshot({ path: `${process.env.SHOT}/portadas-${width}.png` }); await page.locator('.card', { hasText: 'Post' }).last().screenshot({ path: `${process.env.SHOT}/post-${width}.png` }); await page.locator('.pt').screenshot({ path: `${process.env.SHOT}/textos-${width}.png` }); }
    const out = await page.evaluate(() => [...document.querySelectorAll('.pt *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > window.innerWidth + 1; }).length);
    expect(out).toBe(0);
    expect(errs).toEqual([]);
  });
}
