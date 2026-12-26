import { expect, test, type Page } from '@playwright/test';
import { firstTab, nextOf, sideshift, type Ficha } from '../src/lib/ficha';
import { fake, watch, type Tables } from './fake';

const B = 'aaaaaaa1-0000-4000-8000-000000000000';
const C = 'aaaaaaa2-0000-4000-8000-000000000000';
const O = 'aaaaaaa3-0000-4000-8000-000000000000';
const URL_SS = 'https://app.sideshift.app/jobs/prueba';
const ago = (n: number) => new Date(Date.now() + n * 864e5).toISOString();
const empty = (p: Partial<Ficha> = {}): Ficha => ({ brand: { id: B, name: 'Lumen', category: null, website: null, stage: 'contacted', notes: null }, offers: [], camps: [], dels: [], scripts: [], pieces: [], cal: [], inter: [], mails: [], people: [], papers: [], docs: [], money: [], accounts: [], ...p });
const offer = { id: O, title: 'Lumen', source: 'SideShift', url: URL_SS, status: 'applied', offered_rate: 25, currency: 'USD' };

test('lo que toca ahora: una sola cosa, la más urgente', () => {
  const due = { last: '2026-12-01', due: '2026-12-10', count: 1 };
  expect(nextOf(empty()).act).toBe('first');
  expect(nextOf(empty({ contact: due }), '2026-12-12').act).toBe('mail');
  expect(nextOf(empty({ contact: due, offers: [offer] }), '2026-12-12').act).toBe('sideshift');
  expect(nextOf(empty({ contact: due }), '2026-12-05').title).toBe('Esperando su respuesta');
  expect(nextOf(empty({ contact: due, offers: [{ ...offer, status: 'replied' }] }), '2026-12-12').to).toBe(`/centro/ofertas?o=${O}`);
  expect(nextOf(empty({ brand: { ...empty().brand, stage: 'closed' }, contact: due }), '2026-12-12').act).toBeUndefined();
});
test('SideShift: un mensaje sin ver manda, y aceptarte lleva a la oferta', () => {
  const msg = { id: 'x', kind: 'dm', summary: 'Hi!\n\nHere is the brief', happened_at: '2026-12-26T10:00:00Z', external_id: 'msg-1', from_brand: true, seen: false };
  const a = empty({ inter: [msg], offers: [{ ...offer, status: 'replied', external_status: 'Accepted' }], brand: { ...empty().brand, stage: 'closed' } });
  expect([nextOf(a).act, nextOf(a).why, firstTab(a, nextOf(a))]).toEqual(['seen', 'Hi! Here is the brief', 'chat']);
  const b = empty({ inter: [{ ...msg, seen: true }], offers: [{ ...offer, external_status: 'Accepted' }] });
  expect([nextOf(b).title, firstTab(b, nextOf(b))]).toEqual(['¡Te aceptaron!', 'oferta']);
  expect(nextOf(empty({ offers: [{ ...offer, status: 'accepted', external_status: 'Accepted' }], brand: { ...empty().brand, stage: 'active' } })).title).toBe('Todo al día');
  expect(nextOf(empty({ contact: { last: '2026-12-01', due: null, count: 1, auto: true } })).title).toBe('Esperando su respuesta');
});
test('solo un enlace real de SideShift cuenta como SideShift', () => {
  expect(sideshift([{ url: URL_SS }])).toBe(URL_SS);
  expect(sideshift([{ url: 'https://malo.example/sideshift.app/' }, { url: 'https://sideshift.app.malo.example/' }, { url: 'javascript:alert(1)' }, { url: null }])).toBeNull();
});

/** Lo que se sale de la pantalla y los botones muy bajitos. */
const out = (page: Page) => page.evaluate(() => [...document.querySelectorAll('.fm *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > window.innerWidth + 1); }).map((e) => e.className || e.textContent));
const low = (page: Page) => page.evaluate(() => [...document.querySelectorAll('.fm a:not(p a), .fm button, .fm select, .fm input, .fm summary')].filter((e) => { const h = (e as HTMLElement).offsetHeight; return h > 0 && h < 44; }).map((e) => e.textContent));

const DATA: Tables = {
  brands: [{ id: B, name: 'Marca de prueba con nombre largo', category: 'App de prueba', website: 'https://www.ejemplo.example', stage: 'contacted', notes: 'Nota de prueba' }],
  opportunities: [{ ...offer, title: 'Oferta de prueba', notes: 'PAGO\n• $25 por video\n\nTRABAJO\n• Prueba: 3 videos en 7 días', brand_id: B, created_at: ago(-9), brand: { name: 'Marca de prueba' } }],
  campaigns: [{ id: C, title: 'Campaña de prueba', status: 'planning', brief: 'PAGO\n• $25 por video\n\nhttps://ejemplo.example/un-enlace-muy-largo-que-no-debe-salirse-de-la-pantalla-del-telefono', fee: null, currency: 'USD', brand_id: B }],
  scripts: [1, 2, 3].map((n) => ({ id: `s${n}`, title: `Guion ${n}`, hook: 'It is 7 a.m. and my phone just insulted me.', language: 'en', campaign_id: C })),
  deliverables: [{ id: 'd1', campaign_id: C, title: 'Video 1', status: 'delivered', due_on: null }, { id: 'd2', campaign_id: C, title: 'Video 2', status: 'todo', due_on: null }],
  calendar_items: [1, 2, 3, 4, 5, 6].map((n) => ({ id: `k${n}`, title: `Publicar video ${n}`, kind: 'other', starts_at: ago(n), campaign_id: C, done: false })),
  interactions: [{ id: 'i1', brand_id: B, kind: 'dm', summary: 'Postulación enviada\n\nTexto completo del mensaje', happened_at: ago(-20), follow_up_at: ago(-2) }],
  email_drafts: [{ id: 'm1', brand_id: B, subject: 'Correo de prueba', status: 'sent', sent_at: ago(-21), updated_at: ago(-21), archived_at: null }],
  brand_contacts: [{ id: 'p1', brand_id: B, full_name: 'Ana Prueba', role: 'Partnerships', email: 'ana@ejemplo.example' }],
  contracts: [{ id: 'c1', title: 'Contrato de prueba', status: 'signed', signed_on: '2026-12-22', usage_terms: 'Uso orgánico', brand_id: B }],
  social_accounts: [{ id: 'a1', brand_id: B, platform: 'tiktok', handle: 'cuentadeprueba', status: 'warming', brand: null }],
  documents: [{ id: 'f1', kind: 'invoice', number: 'INV-1', status: 'draft', total: 120, currency: 'USD', brand_id: B, opportunity_id: null, campaign_id: null }, { id: 'f2', kind: 'invoice', number: 'INV-OTRA', status: 'draft', total: 9, currency: 'USD', brand_id: 'otra', opportunity_id: null, campaign_id: null }],
  transactions: [{ id: 't1', brand_id: B, kind: 'income', amount: 120, currency: 'USD', status: 'paid', description: 'Pago de prueba' }]
};
for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 850]] as const) {
  test(`ficha de marca: todo en una pantalla y nada se sale (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, DATA);
    const errs = watch(page);
    await page.goto('/centro/marcas');
    await expect(page.getByText('Mira si ya contestaron.')).toBeVisible();
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/marcas-${width}.png`, fullPage: true });
    await page.getByRole('link', { name: 'Abrir ficha' }).click();
    await expect(page.getByRole('heading', { name: 'Mira si ya contestaron' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Abrir en SideShift' })).toHaveAttribute('href', URL_SS);
    await expect(page.locator('.fm-sum')).toContainText('$120');
    await expect(page.locator('.fm-sum')).toContainText('$25 por video');
    await expect(page.getByRole('tab', { name: /Posts/ })).toHaveAttribute('aria-selected', 'true');
    const shot = async (n: string) => { if (process.env.SHOT) await page.waitForTimeout(900), await page.screenshot({ path: `${process.env.SHOT}/ficha-${n}-${width}.png`, fullPage: true }); };
    await shot('posts');
    for (const [tab, titles] of [['Posts', ['Posts y guiones3', 'Próximas fechas6']], ['Oferta', ['Oferta y campaña2']], ['Pagos', ['Contrato y pagos3']], ['Notas', ['Mis notas']], ['Mensajes', ['Historial2', 'Contactos y cuentas2']]] as const) {
      await page.getByRole('tab', { name: new RegExp(tab) }).click();
      for (const t of titles) await expect(page.locator('.fm h2', { hasText: t })).toBeVisible();
      await expect(page.locator('.fm [role=tabpanel]')).toHaveCount(1);
      await expect(page.getByText('INV-OTRA')).toHaveCount(0);
      for (const s of await page.locator('.fm summary').all()) await s.click();
      if (tab === 'Posts') await page.locator('.fm .card', { hasText: 'Próximas fechas' }).getByRole('button', { name: 'Siguientes' }).click();
      if (tab === 'Mensajes') await page.getByRole('button', { name: '+ Contacto' }).click();
      await shot(tab.toLowerCase());
      expect(await out(page), tab).toEqual([]);
      expect(await low(page), tab).toEqual([]);
    }
    let sent: Record<string, unknown> = {};
    page.on('request', (r) => { if (['POST', 'PATCH'].includes(r.method()) && /interactions/.test(r.url())) sent = r.postDataJSON(); });
    await page.getByLabel('Qué pasó').fill('Me contestaron');
    await page.getByRole('button', { name: 'Anotar' }).click();
    await expect.poll(() => [sent.brand_id, sent.kind, sent.summary]).toEqual([B, 'note', 'Me contestaron']);
    await page.getByRole('button', { name: 'Todavía nada' }).click();
    await expect.poll(() => String(sent.follow_up_at ?? '') > new Date().toISOString()).toBe(true);
    expect(errs).toEqual([]);
  });
}
test('si no carga, lo dice y deja probar otra vez', async ({ page, context }) => {
  await fake(context, DATA);
  await context.route('**/rest/v1/contracts**', (r) => r.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' }, json: { message: 'x' } }));
  await page.goto(`/centro/marcas/${B}`);
  await expect(page.getByRole('button', { name: 'Probar otra vez' })).toBeVisible();
});

test('un mensaje de SideShift avisa, se lee en la ficha y se marca visto; la pestaña no se pierde al volver', async ({ page, context }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  const long = Array.from({ length: 12 }, (_, n) => ({ id: `v${n}`, brand_id: B, kind: 'dm', summary: `Mensaje viejo ${n}`, happened_at: ago(-3 - n), external_id: `msg-v${n}`, from_brand: n % 2 === 0, seen: true, follow_up_at: null }));
  await fake(context, { ...DATA, interactions: [{ id: 'n1', brand_id: B, kind: 'dm', summary: '<b>Hi Dailin!</b> You are in.\n\nHere is the brief', happened_at: ago(-0.1), external_id: 'msg-n1', from_brand: true, seen: false, follow_up_at: null, brand: { name: 'Marca de prueba' } }, ...long], sideshift_sync: [{ last_at: ago(-0.05), held: 'Falta corregir un dato en Whop.' }] });
  const errs = watch(page);
  await page.goto(`/centro/marcas/${B}`);
  await expect(page.getByRole('heading', { name: 'Te escribieron por SideShift' })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Mensajes/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.fm-line .now')).toContainText('<b>Hi Dailin!</b>');
  await expect(page.locator('.fm-line li')).toHaveCount(8);
  await page.getByRole('button', { name: 'Siguientes' }).click();
  await expect(page.locator('.fm-line li')).toHaveCount(6);
  await page.getByRole('button', { name: 'Anteriores' }).click();
  await expect(page.getByText(/SideShift: revisado el/)).toBeVisible();
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/ficha-mensaje-820.png`, fullPage: true });
  let sent: Record<string, unknown> = {};
  page.on('request', (r) => { if (r.method() === 'PATCH' && /interactions/.test(r.url())) sent = r.postDataJSON(); });
  await page.getByRole('button', { name: 'Ya lo vi' }).click();
  await expect.poll(() => sent.seen).toBe(true);
  await page.getByRole('tab', { name: /Pagos/ }).click();
  await expect(page.getByText('Falta corregir un dato en Whop.')).toBeVisible();
  await page.getByRole('tab', { name: /Posts/ }).click();
  await page.getByRole('link', { name: /Guion 1/ }).click();
  await page.goBack();
  await expect(page.getByRole('tab', { name: /Posts/ })).toHaveAttribute('aria-selected', 'true');
  await page.goto('/centro/avisos');
  await expect(page.getByText(/Contesta: marca de prueba/i).first()).toBeVisible();
  expect(errs).toEqual([]);
});

test('con muchas marcas y ofertas, las listas van por páginas y la ficha se abre desde la segunda', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const many = Array.from({ length: 12 }, (_, n) => ({ id: `aaaaaaa1-0000-4000-8000-0000000000${10 + n}`, name: `Marca ${n + 1}`, category: null, website: null, stage: 'contacted', notes: null }));
  await fake(context, { ...DATA, brands: many, interactions: [], opportunities: many.map((b, n) => ({ id: `of${n}`, title: `Oferta ${n + 1}`, source: 'SideShift', url: null, status: 'applied', external_status: null, notes: 'PAGO\n• $25 por video', brand_id: b.id, brand: { name: b.name } })) });
  const errs = watch(page);
  await page.goto('/centro/marcas');
  await page.getByRole('tab', { name: 'Lista' }).click();
  await expect(page.locator('.bk-card')).toHaveCount(5);
  await page.getByRole('button', { name: 'Siguientes' }).click();
  await expect(page.locator('.bk-card').first()).toContainText('Marca 6');
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/marcas-lista.png`, fullPage: true });
  await page.locator('.bk-card').first().getByRole('link', { name: 'Abrir ficha' }).click();
  await expect(page).toHaveURL(new RegExp(many[5].id));
  await page.goBack();
  await expect(page.locator('.bk-card').first()).toContainText('Marca 6');
  await page.getByRole('tab', { name: 'Tablero' }).click();
  await expect(page.locator('[data-stage=contacted] .bk-card')).toHaveCount(5);
  await expect(page.locator('[data-stage=contacted] header em')).toHaveText('12');
  await page.goto('/centro/ofertas');
  await expect(page.locator('.of-row')).toHaveCount(5);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/ofertas-lista.png`, fullPage: true });
  expect(errs).toEqual([]);
});
