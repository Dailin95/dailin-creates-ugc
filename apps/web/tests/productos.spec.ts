import { expect, test } from '@playwright/test';
import { cardMail, due, STEPS as CARD } from '../../../supabase/functions/tarjetas/correos';
import { due as saleDue, saleMail, STEPS as SALE } from '../../../supabase/functions/venta/correos';
import { readPage } from '../src/lib/enlaces';
import { onPage, toggled } from '../src/lib/productos';
import { fake, watch } from './fake';

const file = (p: string) => `https://x.co/${p}`, DAY = 86_400_000, NOW = Date.parse('2027-01-20T15:00:00Z');
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
const wide = () => [...document.querySelectorAll('.main button, .main a, .main input, .main iframe, .main label, .main h1, .main h3')].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 2 && !x.closest('.hub-tabs') && (r.right > innerWidth + 1 || r.left < -1); }).map((x) => x.textContent?.slice(0, 30) || x.tagName);

test('correos de cada producto: logo, foto, baja, dirección y lo que compró', () => {
  const look = { logo: 'u/brand/l.png', photo: 'u/brand/f.jpg', accent: '#CE8FFF' }, address = 'PO Box 1, Lake Worth, FL';
  const buyer = { id: 'abcdefgh-1', email: 'ana@example.com', name: '', token: 'f'.repeat(48), amount_cents: 2799, currency: 'USD', is_free: false };
  SALE.forEach((_, n) => {
    const m = saleMail(n, buyer, { mails: {}, look, address, file });
    expect(m.html.match(/<img/g)).toHaveLength(2);
    expect(m.text).not.toMatch(/\{|\}|undefined|\bmira\b/i);
    expect(m.text.includes(address)).toBe(n > 0);
    expect(m.text.includes(`/mi-centro/baja/?t=${buyer.token}`)).toBe(n > 0);
    expect(m.text).toContain('Hola:');
  });
  // La bienvenida es su acceso: con cualquier texto dice con qué correo entra.
  expect(saleMail(0, buyer, { mails: { 0: { message: 'Hola' } }, look, address, file }).text).toMatch(/Entras con este correo: ana@example\.com[\s\S]*\$27\.99/);
  for (const lang of ['es', 'en']) CARD.forEach((_, n) => {
    const m = cardMail(n, { ...buyer, title: 'Feliz día Ana', lang }, { mails: {}, look: {}, address, file });
    expect(m.html.match(/<img/g)).toHaveLength(1);
    expect(m.text).not.toMatch(/\{|\}|undefined|\bmira\b/i);
    expect(m.text.includes(`/tarjetas/baja/?t=${buyer.token}`)).toBe(n > 0);
    expect(m.text.includes('Hola')).toBe(lang === 'es' && n > 0);
  });
  expect(cardMail(1, { ...buyer, title: 'x', lang: 'en' }, { mails: { '1': { title: 'Solo español' }, '1en': { title: 'English only' } }, look: {}, address, file }).text).toContain('English only');
});

test('seguimiento: a quién le toca y cuándo', () => {
  const o = (d: number, p = {}) => ({ status: 'paid', news: true, steps: 0, paid_at: new Date(NOW - d * DAY).toISOString(), ...p });
  expect([due(o(2), {}, true, NOW), due(o(3), {}, true, NOW), due(o(30, { steps: 1 }), {}, true, NOW), due(o(30, { steps: 1 }), {}, false, NOW), due(o(90, { steps: 2 }), {}, true, NOW)]).toEqual([0, 1, 2, 0, 0]);
  expect([due(o(9, { news: false }), {}, true, NOW), due(o(9, { status: 'off' }), {}, true, NOW), due(o(9), { 1: { off: true } }, true, NOW), due(o(21), { 1: { off: true } }, true, NOW)]).toEqual([0, 0, 0, 2]);
  expect([saleDue(o(1), {}, NOW), saleDue(o(2), {}, NOW), saleDue(o(5, { steps: 1 }), {}, NOW), saleDue(o(10, { steps: 2 }), {}, NOW), saleDue(o(99, { steps: 3 }), {}, NOW)]).toEqual([0, 1, 2, 3, 0]);
});

test('poner y quitar un producto de la página de links no toca lo demás', () => {
  const page = readPage({ items: [{ id: 'planner', es: 'Planner gratis', en: 'Free planner', url: 'https://creates.thelaunchera.com/tarjetas/planner/', big: true, noteEn: 'In Spanish' }] });
  const url = 'https://creates.thelaunchera.com/tarjetas/planner';
  expect(onPage(page, url)).toBe(true);
  const off = toggled(page, 'x', url);
  expect(onPage(off, url)).toBe(false);
  expect(toggled(off, 'x', url)).toEqual(page);
  const more = toggled(page, 'Card Studio', 'https://creates.thelaunchera.com/tarjetas/');
  expect(more.items).toHaveLength(2);
  expect(more.items[0]).toEqual(page.items[0]);
});

const P = { id: 'aaaaaaa1-0000-4000-8000-000000000000', kind: 'vendo', name: 'My Everyday V3', about: 'Planner interactivo completo con PDF', price: '$7.99', url: 'https://example.com/planners/', mails: 'Salen de la tienda', position: 1 };
const TABLES = {
  center_shop: [{ price_cents: 2799, is_open: false, follow: true, address: 'PO Box 1, Lake Worth', look: {}, mails: {} }], center_orders: [{ id: 'o1', status: 'paid', email: 'ana@example.com', name: 'Ana', news: true, is_free: true, amount_cents: 0, currency: 'USD', paid_at: '2026-12-29T00:00:00Z', account_at: '2026-12-29T00:00:00Z', emailed_at: '2026-12-29T00:00:00Z', steps: 1, created_at: '2026-12-29T00:00:00Z' }],
  card_shop: [{ price_cents: 799, is_open: true, follow: false, address: '', look: {}, mails: {} }], card_orders: [],
  planner_marketing: [{ is_on: true, address: 'PO Box 1, Lake Worth', look: { logo: 'u/brand/logo.png', photo: 'u/brand/yo.jpg' }, mails: {} }], planner_people: [{ id: 'p', email: 'a@b.co', name: '', verified_at: '2026-12-29T00:00:00Z', news: true, created_at: '2026-12-29T00:00:00Z', sent: [1] }],
  link_pages: [{ content: { items: [{ id: 'planner', es: 'Planner gratis', en: 'Free planner', url: 'http://127.0.0.1:4179/tarjetas/planner/', big: true }] }, is_published: true }],
  products: [P, { ...P, id: P.id.replace('1', '2'), kind: 'gratis', name: 'Self Love Gym', price: '', url: 'https://example.com/workout/', mails: '' }],
  portfolio_settings: [{ is_published: true, socials: { instagram: '@dailincreatesugc', tiktok: 'dailincreatesugc' } }], media_kits: [{ is_published: false }]
};

test('Mis productos: todo junto y los correos de cada uno, en cada tamaño', async ({ page, context }) => {
  test.setTimeout(150_000);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fake(context, TABLES);
  const calls: Record<string, unknown>[] = [], errs = watch(page), wrote: [string, Record<string, unknown>][] = [];
  for (const f of ['venta', 'tarjetas']) await context.route(`**/functions/v1/${f}`, (r) => { const b = (r.request().postDataJSON() ?? {}) as Record<string, unknown>; if (b.action !== 'status') calls.push({ f, ...b }); return r.fulfill({ status: 200, headers: H, json: b.action === 'status' ? { connected: true, charges: true, hook: true, accounts: { members: 1, active: 1 } } : { ok: true, to: 'prueba@example.com' } }); });
  page.on('request', (r) => { if (['PATCH', 'POST'].includes(r.method()) && r.url().includes('/rest/v1/')) wrote.push([new URL(r.url()).pathname.split('/').pop()!, r.postDataJSON() as Record<string, unknown>]); });
  for (const [w, h] of [[320, 640], [390, 844], [820, 1180], [1280, 860]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const [path, see] of [['productos', 'Lo que regalas'], ['venta', 'La venta está cerrada'], ['venta?t=correos', 'El plan está encendido'], ['tarjetas', 'La venta está abierta'], ['tarjetas?t=correos', 'El plan está apagado']]) {
      await page.goto(`/centro/${path}`);
      await expect(page.getByText(see, { exact: true }).first()).toBeVisible();
      expect(await page.evaluate(wide), `${path} ${w}`).toEqual([]);
      if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/pd-${path.replace(/\W/g, '-')}-${w}.png`, fullPage: true });
    }
  }
  await page.goto('/centro/productos');
  const card = (n: string) => page.getByRole('article', { name: n, exact: true });
  await expect(card('Mi Centro')).toContainText('Venta cerrada');
  await expect(card('Mi Centro').getByRole('button', { name: /página de links/ })).toHaveCount(0);
  await expect(card('Planner gratis')).toContainText('1 persona');
  await expect(card('Planner gratis').getByRole('button', { name: 'Sale en tu página de links' })).toHaveAttribute('aria-pressed', 'true');
  await card('Card Studio').getByRole('button', { name: 'Poner en mi página de links' }).click();
  await expect(page.getByText('Agregado a tu página de links.')).toBeVisible();
  expect((wrote.at(-1)![1].content as { items: { url: string }[] }).items.map((x) => x.url)).toEqual(['http://127.0.0.1:4179/tarjetas/planner/', 'http://127.0.0.1:4179/tarjetas/']);
  await page.getByRole('button', { name: 'Copiar todos los links' }).click();
  const all = await page.evaluate(() => navigator.clipboard.readText());
  expect(all).toContain('My Everyday V3: https://example.com/planners/');
  expect(all).toContain('Instagram: https://www.instagram.com/dailincreatesugc');
  expect(all).not.toMatch(/Mi Centro|Media kit/);
  await page.getByRole('button', { name: 'Agregar otro producto' }).click();
  await page.getByLabel('Nombre').fill('Stickers');
  await page.getByLabel('Link', { exact: true }).fill('javascript:alert(1)');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Pega un link que empiece con https://')).toBeVisible();
  await page.getByLabel('Link', { exact: true }).fill('example.com/stickers');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Guardado')).toBeVisible();
  expect(wrote.at(-1)).toEqual(['products', { kind: 'vendo', name: 'Stickers', about: '', price: '', url: 'https://example.com/stickers', mails: '', position: 5 }]);
  // Mi Centro: el logo y la foto del planner con un toque, y la bienvenida no se puede apagar.
  await card('Mi Centro').getByRole('link', { name: 'Sus correos' }).click();
  const mail = page.frameLocator('iframe[title="Vista previa del correo"]');
  await expect(mail.locator('img')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'No mandar este' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Usar los mismos del planner gratis' }).click();
  await expect(mail.locator('img')).toHaveCount(2);
  expect(wrote.at(-1)).toMatchObject(['center_shop', { look: { logo: 'u/brand/logo.png', photo: 'u/brand/yo.jpg' } }]);
  await page.getByRole('button', { name: 'Tu mes en una sola pantalla' }).click();
  await page.getByRole('button', { name: 'Enviarme una prueba' }).click();
  await expect(page.getByText('Prueba enviada a prueba@example.com')).toBeVisible();
  expect(calls.at(-1)).toEqual({ f: 'venta', action: 'preview', send: 3 });
  // Card Studio: cada idioma guarda lo suyo.
  await page.goto('/centro/tarjetas?t=correos');
  await page.getByRole('button', { name: 'En inglés' }).click();
  await page.getByRole('button', { name: 'Have you sent your card yet?' }).click();
  await page.getByText('Cambiar el texto del correo 2').click();
  await page.getByLabel('Título', { exact: true }).fill('Ready to send?');
  await expect(mail.getByRole('heading', { name: 'Ready to send?' })).toBeVisible();
  await page.getByRole('button', { name: 'Enviarme una prueba' }).click();
  await expect(page.getByText('Prueba enviada a')).toBeVisible();
  expect(calls.at(-1)).toEqual({ f: 'tarjetas', action: 'mail-test', n: 1, lang: 'en' });
  expect(wrote.at(-1)).toMatchObject(['card_shop', { mails: { '1en': { title: 'Ready to send?' } } }]);
  await page.getByRole('button', { name: 'Encender el plan' }).click();
  await expect(page.getByText('Escribe primero tu dirección postal.')).toBeVisible();
  expect(errs).toEqual([]);
});

test('Card Studio: darse de baja desde el correo', async ({ page, context }) => {
  let got = '';
  await context.route('**/functions/v1/tarjetas', (r) => { got = r.request().postData() ?? ''; return r.fulfill({ status: 200, headers: H, json: { ok: true } }); });
  await page.goto('/tarjetas/baja/?t=abc&l=en');
  await page.getByRole('button', { name: 'Unsubscribe' }).click();
  await expect(page.getByRole('heading', { name: 'Done' })).toBeVisible();
  expect(JSON.parse(got)).toEqual({ action: 'bye', token: 'abc' });
});
