import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { linkUrl } from '../src/lib/enlaces';
import { fake, watch, type Tables } from './fake';

const vid = (n: string, t: string, d = 'Muestra propia, no pagada', category = 'Skincare y belleza') => ({ title: t, title_en: '', description: d, category, media_path: `site/colecciones/${n}.mp4`, media_kind: 'video', is_published: true });
const real = process.env.REAL ? JSON.parse(readFileSync(process.env.REAL, 'utf8')) : null;
const data = (link: object[], kit = true): Tables => ({
  portfolio_settings: [real ?? { headline: 'UGC', bio: 'Creo contenido de skincare, bienestar y tech.', contact_email: 'prueba@example.com', socials: { instagram: 'prueba', tiktok: 'prueba' }, is_published: true,
    sections: [{ type: 'portrait', items: ['site/retrato.webp'] }, { type: 'packages', items: [{ name: '1 video', text: '', price: '$120 USD' }] }, { type: 'projects', items: [{ name: 'Red Mile Deli', url: 'https://example.com', cover: 'site/colecciones/web-red-mile-deli.webp', ai: true }] }] }],
  portfolio_items: [vid('reel-sundae', 'Sundae: esto no es crema batida'), vid('reel-curology', 'Curology: parches y gel'), vid('video-serum', 'Serum', 'Concepto con IA'), vid('reel-daisy', 'Daisy, de la caja al spray'), vid('delusion-ep1', 'Uno', 'Concepto con IA', 'Serie animada'), vid('delusion-ep2', 'Dos', 'Concepto con IA', 'Serie animada')],
  media_kits: kit ? [{ language: 'es', is_published: true }] : [],
  link_pages: link as Tables[string]
});

for (const width of [320, 390, 820, 1280]) {
  test(`la página de links abre y todo lleva a su lugar (${width})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 844 });
    await fake(context, data([{ content: {}, is_published: true }]));
    if (process.env.FONTS) await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ contentType: 'text/css', body: readFileSync(process.env.FONTS as string, 'utf8') }));
    const errs = watch(page);
    await page.goto('/links?lang=es');
    const m = page.locator('main');
    await expect(m.getByRole('heading', { level: 1 })).toHaveText('Aquí está todo lo mío.');
    await expect(m.getByRole('link', { name: 'Mira mi trabajo' })).toHaveAttribute('href', '/');
    await expect(m.getByRole('link', { name: 'Trabaja conmigo' })).toHaveAttribute('href', '/#contacto');
    await expect(m.getByRole('link', { name: 'Mi media kit' })).toHaveAttribute('href', '/media-kit');
    await expect(m.getByRole('link', { name: 'Paquetes y precios' })).toContainText('Desde $120 USD');
    await expect(m.getByRole('link', { name: 'Escríbeme un correo' })).toHaveAttribute('href', /^mailto:.+@/);
    await expect(m.locator('.lk-ai')).toBeVisible();
    // Solo videos suyos, cada uno con su aviso. La serie enseña el último capítulo que ya salió.
    await expect(m.locator('.lk-reels li')).toHaveCount(3);
    await expect(m.getByText('Muestra propia, no pagada')).toHaveCount(3);
    await expect(m.locator('.lk-reels')).not.toContainText('Serum');
    await expect(m.locator('.lk-cards img').first()).toHaveAttribute('src', /delusion-ep2\.webp/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    // En el teléfono los dos botones grandes se ven sin bajar.
    if (width === 390) expect((await m.getByRole('link', { name: 'Trabaja conmigo' }).boundingBox())!.y).toBeLessThan(700);
    if (process.env.SHOTS) {
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } window.scrollTo(0, 0); });
      await page.screenshot({ path: `${process.env.SHOTS}/links-${width}.png`, fullPage: true });
    }
    await m.getByRole('button', { name: /^Ver: Sundae/ }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'EN' }).click();
    await expect(m.getByRole('link', { name: 'Work with me' })).toBeVisible();
    await m.getByRole('link', { name: 'Work with me' }).click();
    await expect(page).toHaveURL(/\/#contacto$/);
    expect(errs).toEqual([]);
  });
}

test('oculta lo dice, y el media kit sin publicar no sale', async ({ page, context }) => {
  const t = data([{ content: {}, is_published: true }], false);
  await fake(context, t);
  await page.goto('/links?lang=es');
  await expect(page.getByRole('link', { name: 'Trabaja conmigo' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Mi media kit' })).toHaveCount(0);
  t.link_pages.length = 0;
  await page.reload();
  await expect(page.getByText('no está disponible por ahora')).toBeVisible();
});

for (const width of [390, 1280]) test(`en el Centro se agrega un link y se publica (${width})`, async ({ page, context }) => {
  await page.setViewportSize({ width, height: 844 });
  await fake(context, data([]));
  const errs = watch(page);
  await page.goto('/centro/links');
  await page.getByRole('button', { name: '+ Agregar un link' }).click();
  await page.getByRole('button', { name: 'Publicar y tener mi link' }).click();
  await expect(page.getByText(/le falta el texto/)).toBeVisible();
  const last = page.locator('.lka-items li').last();
  await last.getByLabel('Texto').fill('Mi guía');
  await last.getByLabel('Link').fill('example.com/guia');
  await expect(page.locator('.lka-view').getByRole('link', { name: 'Mi guía' })).toHaveAttribute('href', 'https://example.com/guia');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/editor-${width}.png`, fullPage: true });
  const sent = page.waitForRequest((r) => r.method() === 'POST' && r.url().includes('link_pages'));
  await page.getByRole('button', { name: 'Publicar y tener mi link' }).click();
  const body = (await sent).postDataJSON();
  expect(body).toMatchObject({ is_published: true });
  expect(body.content.items.at(-1)).toMatchObject({ es: 'Mi guía' });
  await expect(page.getByRole('button', { name: 'Copiar link de Página de links' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errs).toEqual([]);
});

test('un link peligroso no sale', () => {
  for (const u of ['javascript:alert(1)', 'data:text/html,x', 'http://x.com', '', 'hola']) expect(linkUrl(u), u).toBe('');
  expect(linkUrl('hola@x.com')).toBe('mailto:hola@x.com');
});

test('tocar el planner abre el planner, no la portada', async ({ page, context }) => {
  const item = (id: string, url: string) => ({ id, url, es: id, en: id, noteEs: '', noteEn: '', big: true, hidden: false });
  for (const url of ['/tarjetas/planner/', '/planner/']) {
    await fake(context, data([{ content: { items: [item('Planner gratis', url)] }, is_published: true }]));
    await page.goto('/links?lang=es');
    await page.locator('main').getByRole('link', { name: 'Planner gratis' }).click();
    await expect(page.getByLabel('Tu correo', { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/planner\/$/);
  }
});
