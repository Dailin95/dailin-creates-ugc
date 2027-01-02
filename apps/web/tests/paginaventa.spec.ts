import { expect, test } from '@playwright/test';
import { watch } from './fake';
// La página que vende «Mi Centro»: todo lo que dice «toca» tiene que responder, y nada se sale del teléfono.
for (const [n, w, h] of [['chico', 320, 700], ['iphone', 390, 844], ['ipad', 798, 1148], ['pc', 1280, 900]] as const)
  test(`se puede probar Mi Centro en la página de venta (${n})`, async ({ page, context }) => {
    await page.setViewportSize({ width: w, height: h });
    await context.route('https://mock.supabase.co/**', (r) => r.fulfill({ headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: { open: true, price_cents: 2799 } }));
    const errs = watch(page);
    const foto = async (k: string, full = false) => { if (process.env.FOTOS) { await page.waitForTimeout(700); await page.screenshot({ path: `${process.env.FOTOS}/pv-${n}-${k}.png`, fullPage: full }); } };
    await page.goto('/mi-centro/');
    const d = page.locator('#demo'), tip = page.locator('#tip');
    const casa = () => d.getByRole('button', { name: '‹ Inicio' }).click(), ir = async (k: string) => { await casa(); await d.getByRole('button', { name: k, exact: true }).click(); };
    await foto('1');
    await page.getByLabel('¿Cómo te llamas?').fill('Ana');
    await expect(d.locator('h3')).toContainText('Ana');
    await d.getByRole('button', { name: /Qué hago ahora/ }).click();
    await expect(d.locator('h3')).toContainText('Ana');
    await foto('hoy');
    await d.getByRole('button', { name: '1 hora' }).click();
    await expect(d).toContainText('Mi escritorio antes y después');
    await d.getByRole('button', { name: 'Ya lo hice' }).click();
    await expect(d).toContainText('1 de 5 hechas');
    await ir('Mes');
    await d.getByRole('button', { name: '12 de enero, con un post' }).click();
    await foto('mes');
    await d.getByRole('button', { name: '13 de enero, mover aquí' }).click();
    await expect(tip).toContainText('pasó del 12 al 13');
    await ir('Grabar');
    await d.getByRole('button', { name: 'Empezar' }).click();
    await page.waitForTimeout(900);
    const y = await d.locator('.d-txt').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m42);
    expect(y).toBeLessThan(-8);
    await d.getByRole('button', { name: 'Pausar' }).click();
    await foto('guion');
    await ir('Post');
    await d.getByLabel('Frase del post').fill('<b>Hola</b> lunes');
    await expect(d.locator('.d-post b')).toHaveText('<b>Hola</b> lunes');
    await d.getByLabel('Frase del post').fill('Empecé con lo que tenía');
    await d.getByRole('button', { name: 'Crema' }).click();
    await foto('post');
    await ir('Ofertas');
    await d.getByRole('button', { name: 'Leer la oferta' }).click();
    await expect(d.locator('.d-got')).toContainText('No lo dice');
    await foto('oferta');
    await expect(page.locator('#list .ok')).toHaveCount(4);
    await page.locator('#list button').first().click();
    await expect(d.locator('h3')).toHaveText('Enero');
    const fotos = page.locator('#trae button');
    await expect(fotos).toHaveCount(8);
    for (let i = 0; i < 8; i++) {
      await fotos.nth(i).click();
      await expect(fotos.nth(i)).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('#trae [aria-expanded=true]')).toHaveCount(1);
      expect(await fotos.nth(i).evaluate((e) => { const c = e.querySelector('.c')!; return c.scrollHeight - c.clientHeight + Math.max(0, c.scrollWidth - c.clientWidth); })).toBe(0);
    }
    await foto('fotos');
    await page.locator('#faces').getByRole('button', { name: /Vera/ }).click();
    await expect(page.locator('#bub')).toContainText('marcas');
    await page.locator('.strip').evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(page.locator('#bar')).toBeVisible();
    await page.locator('#bar').click();
    await expect(page.getByLabel('Tu nombre')).toHaveValue('Ana');
    await expect(page.locator('#bar')).toBeHidden();
    const out = await page.evaluate(() => ({ page: document.documentElement.scrollWidth - innerWidth, cut: [...document.querySelectorAll('button:not([hidden]), a, input, h1, h2')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1); }).map((e) => e.textContent), low: [...document.querySelectorAll('main button, .hero button, .btn')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height < 43.5; }).map((e) => e.textContent) }));
    expect(out).toEqual({ page: 0, cut: [], low: [] });
    for (const im of await page.locator('img').all()) { await im.scrollIntoViewIfNeeded(); await expect.poll(() => im.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0); }
    await page.evaluate(() => scrollTo(0, 0)); await foto('todo', true);
    expect(errs).toEqual([]);
  });
