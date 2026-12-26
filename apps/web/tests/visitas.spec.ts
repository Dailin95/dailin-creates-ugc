import { expect, test, type BrowserContext } from '@playwright/test';
import { sourceOf } from '../src/lib/origen';
import { fake, watch, type Tables } from './fake';

const DATA = {
  portfolio_settings: [{ display_name: 'Dailin Creates UGC', headline: 'UGC', bio: 'Hola', contact_email: 'prueba@example.com', socials: { instagram: 'prueba' }, sections: [], is_published: true }],
  portfolio_items: [{ id: 'v', title: 'Rutina', title_en: null, description: null, brand_name: null, category: 'Skincare y belleza', media_path: 'site/x.mp4', media_kind: 'video', is_published: true }]
};
type Hit = { visit: string; kind: string; label: string | null; source?: string };
/** `visitor`: alguien de fuera, sin sesión. Playwright se anuncia como robot, así que aquí se disimula. */
async function open(ctx: BrowserContext, visitor: boolean, more: Tables = {}) {
  await fake(ctx, { ...DATA, ...more });
  await ctx.addInitScript((out) => {
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
    const ua = navigator.userAgent.replace('Headless', '');
    Object.defineProperty(navigator, 'userAgent', { get: () => ua });
    if (out) localStorage.removeItem('sb-mock-auth-token');
  }, visitor);
  const hits: Hit[] = [];
  const page = await ctx.newPage();
  page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/portfolio_events')) hits.push(r.postDataJSON() as Hit); });
  return { page, hits };
}

test('una visita de fuera cuenta una vez, con lo que abre', async ({ context }) => {
  const { page, hits } = await open(context, true);
  const errs = watch(page);
  await page.goto('/?lang=es&utm_source=instagram');
  await expect.poll(() => hits.filter((h) => h.kind === 'visita').length).toBe(1);
  expect(hits[0].source).toBe('Instagram');
  await page.locator('.pfx-phone').first().click();
  await expect.poll(() => hits.some((h) => h.kind === 'video' && h.label === 'Rutina')).toBe(true);
  await page.keyboard.press('Escape');
  await page.locator('#contacto').scrollIntoViewIfNeeded();
  await expect.poll(() => hits.some((h) => h.kind === 'seccion' && h.label === 'contacto')).toBe(true);
  await page.reload();
  await page.waitForTimeout(1200);
  expect(hits.filter((h) => h.kind === 'visita')).toHaveLength(1);
  expect(new Set(hits.map((h) => h.visit)).size).toBe(1);
  expect(errs).toEqual([]);
});

test('en la página de links cuenta la visita y cada botón que tocan', async ({ context }) => {
  const { page, hits } = await open(context, true, { link_pages: [{ content: {}, is_published: true }] });
  await page.goto('/links?lang=en&utm_source=instagram');
  await expect.poll(() => hits.filter((h) => h.kind === 'visita').length).toBe(1);
  await expect.poll(() => hits.some((h) => h.kind === 'seccion' && h.label === 'enlaces')).toBe(true);
  await page.getByRole('button', { name: /^Play: Rutina/ }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Work with me' }).click();
  // El nombre se guarda en español aunque la página esté en inglés.
  await expect.poll(() => hits.filter((h) => h.kind === 'enlace').map((h) => h.label)).toEqual(['Video: Rutina', 'Trabaja conmigo']);
  await page.waitForTimeout(800);
  expect(hits.filter((h) => h.kind === 'visita')).toHaveLength(1);
});

test('Dailin no cuenta: con sesión, después de cerrarla, ni con ?yo=1', async ({ browser }) => {
  const a = await browser.newContext({ serviceWorkers: 'block' });
  const one = await open(a, false);
  await one.page.goto('/centro/visitas');
  await expect(one.page.locator('h1')).toHaveText('Visitas');
  await one.page.goto('/');
  await expect(one.page.locator('.pfx-phone').first()).toBeAttached();
  await one.page.waitForTimeout(800);
  await a.addInitScript(() => localStorage.removeItem('sb-mock-auth-token'));
  await one.page.goto('/');
  await expect(one.page.locator('.pfx-phone').first()).toBeAttached();
  await one.page.waitForTimeout(800);
  expect(one.hits).toEqual([]);

  const b = await browser.newContext({ serviceWorkers: 'block' });
  const two = await open(b, true);
  await two.page.goto('/?yo=1');
  await expect(two.page).toHaveURL(/\/$/);
  await two.page.goto('/');
  await two.page.waitForTimeout(1200);
  expect(two.hits).toEqual([]);
});

const days = Array.from({ length: 30 }, (_, i) => ({ d: new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10), n: [0, 2, 1, 5, 3, 0, 4][i % 7] }));
const STATS = { total: 62, previous: 0, today: 2, contacted: 4, since: '2026-12-01T12:00:00Z', days, sources: [{ k: 'Instagram', n: 40 }, { k: 'Directo', n: 22 }], devices: [{ k: 'telefono', n: 50 }, { k: 'computadora', n: 12 }], langs: [{ k: 'es', n: 45 }, { k: 'en', n: 17 }], sections: [{ k: 'ugc', n: 51 }, { k: 'servicios', n: 20 }], opened: [{ t: 'video', k: 'Rutina de piel', n: 18 }], contacts: [{ t: 'red', k: 'Instagram', n: 9 }, { t: 'solicitud', k: null, n: 3 }] };
for (const [width, height] of [[390, 844], [820, 1180], [1280, 800]] as const) {
  test(`la pantalla de visitas muestra los números (${width})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, { portfolio_stats: [STATS], link_stats: [{ ...STATS, total: 40, contacted: 26, sections: [], contacts: [], opened: [{ t: 'enlace', k: 'Mira mi trabajo', n: 19 }, { t: 'enlace', k: 'Instagram', n: 8 }] }] });
    const errs = watch(page);
    await page.goto('/centro/visitas');
    await expect(page.locator('.vi-tiles')).toContainText('62');
    await page.locator('.vi-plot button').nth(3).click();
    await expect(page.locator('.vi-dh')).toContainText('5 visitas');
    await expect(page.getByText('Enviaron el formulario')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/vi-${width}.png`, fullPage: true });
    await page.getByRole('button', { name: 'Página de links' }).click();
    await expect(page.locator('.vi-tiles')).toContainText('40');
    await expect(page.locator('.vi-tiles')).toContainText('65 de cada 100');
    await expect(page.getByText('Mira mi trabajo')).toBeVisible();
    await expect(page.getByText('Enviaron el formulario')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/vi-links-${width}.png`, fullPage: true });
    expect(errs).toEqual([]);
  });
}

test('de dónde llega una visita', () => {
  const h = 'creates.thelaunchera.com';
  expect(sourceOf('', 'https://l.instagram.com/?u=x', '', h)).toBe('Instagram');
  expect(sourceOf('?utm_source=tiktok', 'https://google.com', '', h)).toBe('TikTok');
  expect(sourceOf('', `https://${h}/legal`, '', h)).toBe('Directo');
  expect(sourceOf('', 'https://www.marca.com/equipo?x=1', '', h)).toBe('marca.com');
  expect(sourceOf('', '', '', h)).toBe('Directo');
});
