import { expect, test, type Browser } from '@playwright/test';
import { fake, watch, type Cloud } from './fake';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAE0lEQVR42mP8z4APMOGVZRip0gBBLAETee26JgAAAABJRU5ErkJggg==', 'base64');
async function device(browser: Browser, cloud: Cloud, width = 1280) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, locale: 'es', serviceWorkers: 'block' });
  await fake(ctx, {}, cloud);
  const page = await ctx.newPage();
  const errs = watch(page);
  await page.goto('/centro/portadas');
  await expect(page.locator('button:visible', { hasText: 'Fotos' }).first()).toBeVisible();
  return { page, errs };
}
const open = (page: Awaited<ReturnType<typeof device>>['page'], t: string) => page.locator('button:visible', { hasText: t }).first().click();
const has = (cloud: Cloud, dir: string) => [...cloud.keys()].filter((k) => k.includes(`/${dir}/`));

test('un diseño y una foto pasan de un dispositivo a otro, y borrar también', async ({ browser }) => {
  const cloud: Cloud = new Map();
  const a = await device(browser, cloud);
  await open(a.page, 'Fotos');
  await a.page.locator('input[type=file]').first().setInputFiles({ name: 'mi foto.png', mimeType: 'image/png', buffer: PNG });
  await expect.poll(() => has(cloud, 'fotos').length, { timeout: 15_000 }).toBe(1);
  await open(a.page, 'Mis diseños');
  await a.page.getByRole('button', { name: 'Guardar una copia' }).click();
  await expect.poll(() => has(cloud, 'disenos').length, { timeout: 15_000 }).toBe(1);

  const b = await device(browser, cloud);
  await open(b.page, 'Mis diseños');
  await expect(b.page.locator('.ds-grid.des > div')).toHaveCount(1, { timeout: 15_000 });
  await open(b.page, 'Fotos');
  await expect(b.page.locator('.ds-grid img').first()).toBeVisible();

  // Se borra en el segundo y desaparece del primero.
  b.page.on('dialog', (d) => void d.accept());
  await open(b.page, 'Mis diseños');
  await b.page.locator('.ds-grid.des .del').first().click();
  await expect.poll(() => has(cloud, 'borrados').length, { timeout: 15_000 }).toBe(1);
  await a.page.evaluate(() => window.dispatchEvent(new Event('dc:mio')));
  await expect(a.page.locator('.ds-grid.des > div')).toHaveCount(0, { timeout: 15_000 });
  expect([...a.errs, ...b.errs]).toEqual([]);
});
